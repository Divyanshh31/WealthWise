package in.wealthwise.planning;
import in.wealthwise.common.Workspace;
import in.wealthwise.finance.FinanceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
@RestController @RequestMapping("/api/v1/scenarios")
public class ScenarioController {
    final ScenarioService service;public ScenarioController(ScenarioService service){this.service=service;}
    public record Save(@NotBlank @Size(max=120) String name,@NotNull @Valid Planning.Scenario scenario){}
    @GetMapping public List<Map<String,Object>> list(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope){return service.list(Workspace.user(jwt),FinanceService.shared(scope));}
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Map<String,UUID> save(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope,@Valid @RequestBody Save body){return Map.of("id",service.save(Workspace.user(jwt),FinanceService.shared(scope),body.name(),body.scenario()));}
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope,@PathVariable UUID id){service.delete(Workspace.user(jwt),FinanceService.shared(scope),id);}
}

