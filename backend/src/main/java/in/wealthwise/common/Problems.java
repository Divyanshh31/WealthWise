package in.wealthwise.common;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.*;
import jakarta.validation.ConstraintViolationException;
import java.io.IOException;
import java.net.URI;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.web.*;
import org.springframework.web.bind.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.beans.TypeMismatchException;
import org.springframework.security.access.AccessDeniedException;

@RestControllerAdvice
public class Problems {
    public static class Failure extends RuntimeException {
        public final int status;
        public final int retry;
        public Failure(int status,String code){this(status,code,0);}
        public Failure(int status,String code,int retry){
            super(code);this.status=status;this.retry=retry;
        }
    }
    static ProblemDetail problem(int status,String code,String path) {
        var p=ProblemDetail.forStatus(status);
        p.setType(URI.create("urn:wealthwise:problem:"+code.toLowerCase(Locale.ROOT)));
        p.setProperty("code",code);
        p.setProperty("errors",Map.of());
        p.setInstance(URI.create(path));
        return p;
    }
    public static void security(ObjectMapper json,HttpServletRequest req,HttpServletResponse res,int status) throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        if(status==401)res.setHeader("WWW-Authenticate","Bearer");
        json.writeValue(res.getOutputStream(),problem(status,status==401?"AUTH_REQUIRED":"FORBIDDEN",req.getRequestURI()));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> handle(Exception ex,HttpServletRequest request){
        int status=500;
        String code="INTERNAL_ERROR";
        int retry=0;
        var errors=new LinkedHashMap<String,String>();
        if(ex instanceof Failure f){
            status=f.status;code=f.getMessage();retry=f.retry;
        }else if(ex instanceof BindException b){
            status=400;code="VALIDATION_FAILED";
            b.getFieldErrors().forEach(e->errors.putIfAbsent(e.getField(),e.getDefaultMessage()));
        }else if(ex instanceof HttpMessageNotReadableException || ex instanceof TypeMismatchException
            || ex instanceof ConstraintViolationException || ex instanceof ServletRequestBindingException){
            status=400;code="VALIDATION_FAILED";
            if(ex instanceof MissingServletRequestParameterException m)errors.put(m.getParameterName(),"Required");
        }else if(ex instanceof MaxUploadSizeExceededException){
            status=413;code="FILE_TOO_LARGE";
        }else if(ex instanceof AccessDeniedException){
            status=403;code="FORBIDDEN";
        }else if(ex instanceof DataIntegrityViolationException){
            status=409;code="DATA_CONFLICT";
        }else if(ex instanceof ErrorResponse e){
            status=e.getStatusCode().value();
            code=switch(status){
                case 400 -> "VALIDATION_FAILED";
                case 401 -> "AUTH_REQUIRED";
                case 403 -> "FORBIDDEN";
                case 404 -> "NOT_FOUND";
                case 405 -> "METHOD_NOT_ALLOWED";
                case 409 -> "CONFLICT";
                case 415 -> "UNSUPPORTED_MEDIA_TYPE";
                default -> "REQUEST_FAILED";
            };
        }else{
            org.slf4j.LoggerFactory.getLogger(Problems.class).error("Unhandled error type {}",ex.getClass().getName());
        }
        var p=problem(status,code,request.getRequestURI());
        p.setProperty("errors",errors);
        var result=ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON);
        if(retry>0)result.header("Retry-After",Integer.toString(retry));
        return result.body(p);
    }
}
