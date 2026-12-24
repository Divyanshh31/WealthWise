package in.wealthwise.common;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
@Component
public class RequestIdFilter extends OncePerRequestFilter {
    private static final org.slf4j.Logger LOG=org.slf4j.LoggerFactory.getLogger(RequestIdFilter.class);
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException {
        String id=req.getHeader("X-Request-Id");
        if(id==null||!id.matches("[A-Za-z0-9._-]{1,80}"))id=UUID.randomUUID().toString();
        res.setHeader("X-Request-Id",id);
        try{MDC.put("requestId",id);chain.doFilter(req,res);}
        finally{Object route=req.getAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);LOG.info("request {} {} status {}",req.getMethod(),route==null?"unmapped":route,res.getStatus());MDC.remove("requestId");}
    }
}

