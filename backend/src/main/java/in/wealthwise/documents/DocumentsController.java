package in.wealthwise.documents;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
@RestController @RequestMapping("/api")
public class DocumentsController {
    final Documents service;
    public DocumentsController(Documents service){this.service=service;}
    @PostMapping("/preview") public Map<String,Object> preview(@RequestParam MultipartFile file){return service.preview(file);}
    @PostMapping("/documents") public void index(@AuthenticationPrincipal Jwt auth,@RequestParam MultipartFile file,@RequestParam boolean shared){service.index(auth,file,shared);}
    @DeleteMapping("/documents") public void forget(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared,@RequestParam String name){service.forget(auth,shared,name);}
    @PostMapping("/ask") public Map<String,Object> ask(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared,@RequestBody Map<String,String> body){return service.ask(auth,shared,body);}
}

