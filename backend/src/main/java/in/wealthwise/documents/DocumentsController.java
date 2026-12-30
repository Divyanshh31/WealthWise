package in.wealthwise.documents;
import in.wealthwise.common.Workspace;
import in.wealthwise.finance.FinanceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.time.YearMonth;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController @RequestMapping("/api")
public class DocumentsController {
    final Documents service;final StatementService statements;final AssistantService assistant;
    public DocumentsController(Documents service,StatementService statements,AssistantService assistant){this.service=service;this.statements=statements;this.assistant=assistant;}
    public record Ask(@NotBlank @Size(max=800) String question,String language,YearMonth month){}
    @PostMapping("/preview") public StatementService.Preview preview(@AuthenticationPrincipal Jwt jwt,@RequestParam MultipartFile file,@RequestParam(defaultValue="false") boolean shared){return statements.preview(Workspace.user(jwt),shared,file);}
    @PostMapping("/v1/statements/preview") public StatementService.Preview versionedPreview(@AuthenticationPrincipal Jwt jwt,@RequestParam MultipartFile file,@RequestParam(defaultValue="personal") String scope){return statements.preview(Workspace.user(jwt),FinanceService.shared(scope),file);}
    @PostMapping("/documents") public void index(@AuthenticationPrincipal Jwt auth,@RequestParam MultipartFile file,@RequestParam boolean shared){service.index(Workspace.user(auth),file,shared);}
    @GetMapping("/v1/documents/excerpts/{id}")
    public DocumentRepository.Excerpt excerpt(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope){
        return service.excerpt(Workspace.user(jwt),FinanceService.shared(scope),id);
    }
    @DeleteMapping("/documents") public void forget(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared,@RequestParam String name){service.forget(Workspace.user(auth),shared,name);}
    @PostMapping("/ask") public AssistantService.Reply ask(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared,@Valid @RequestBody Ask body,HttpServletRequest req){return reply(auth,shared,body,req);}
    @PostMapping("/v1/assistant/ask") public AssistantService.Reply askV1(@AuthenticationPrincipal Jwt auth,@RequestParam(defaultValue="personal") String scope,@Valid @RequestBody Ask body,HttpServletRequest req){return reply(auth,FinanceService.shared(scope),body,req);}
    private AssistantService.Reply reply(Jwt auth,boolean shared,Ask body,HttpServletRequest req){return assistant.ask(Workspace.user(auth),shared,body.question(),Objects.toString(body.language(),"en-IN"),body.month(),req.getRemoteAddr());}
    @PostMapping(value="/v1/assistant/ask/stream",produces="text/event-stream")
    public SseEmitter stream(@AuthenticationPrincipal Jwt auth,@RequestParam(defaultValue="personal") String scope,@Valid @RequestBody Ask body,HttpServletRequest req){return events(reply(auth,FinanceService.shared(scope),body,req));}
    @GetMapping(value="/v1/assistant/ask/stream",produces="text/event-stream")
    public SseEmitter streamGet(@AuthenticationPrincipal Jwt auth,@RequestParam(defaultValue="personal") String scope,@RequestParam String question,@RequestParam(defaultValue="en-IN") String language,@RequestParam(required=false) YearMonth month,HttpServletRequest req){return events(reply(auth,FinanceService.shared(scope),new Ask(question,language,month),req));}
    private SseEmitter events(AssistantService.Reply result){
        // Do not disclose unverified provider tokens. Stream only the validated/fallback answer.
        var emitter=new SseEmitter(30000L);
        try{
            for(String token:result.answer().split("(?<=\\s)"))emitter.send(SseEmitter.event().name("token").data(token));
            emitter.send(SseEmitter.event().name("citations").data(result));emitter.complete();
        }catch(Exception e){emitter.completeWithError(e);}
        return emitter;
    }
}

