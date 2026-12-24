package in.wealthwise.family;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/family")
public class FamilyRoleController {
    final FamilyService service;
    public FamilyRoleController(FamilyService service){this.service=service;}
    record Role(@NotNull @Pattern(regexp="ADMIN|MEMBER|VIEWER") String role){}
    record Target(@NotNull UUID accountId){}
    private UUID me(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    @PatchMapping("/members/{id}/role") public void role(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody Role body){service.setRole(me(jwt),id,body.role());}
    @PostMapping("/transfer") public void transfer(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Target body){service.transfer(me(jwt),body.accountId());}
    @DeleteMapping public void close(@AuthenticationPrincipal Jwt jwt){service.close(me(jwt));}
}
