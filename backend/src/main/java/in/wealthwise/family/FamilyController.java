package in.wealthwise.family;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/family")
public class FamilyController {
    private final FamilyService service;
    public FamilyController(FamilyService service){this.service=service;}
    private UUID me(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    public record Name(@NotBlank @Size(max=80) String name){}
    public record Invitation(@NotBlank @Email @Size(max=254) String name){}
    @GetMapping public Map<String,Object> info(@AuthenticationPrincipal Jwt jwt){return service.info(me(jwt));}
    @PostMapping public void create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Name body){service.create(me(jwt),body.name());}
    @PostMapping("/invite") public void invite(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Invitation body){service.invite(me(jwt),body.name());}
    @PostMapping("/accept") public void accept(@AuthenticationPrincipal Jwt jwt,@RequestParam UUID id){service.accept(me(jwt),id);}
    @DeleteMapping("/{account}") public void remove(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID account){service.remove(me(jwt),account);}
}

