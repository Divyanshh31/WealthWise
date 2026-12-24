package in.wealthwise.planning;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api")
public class PlanningController {
    private final Planning service;
    public PlanningController(Planning service){this.service=service;}
    @PostMapping("/plan") public Map<String,Object> plan(@jakarta.validation.Valid @RequestBody Planning.Scenario body){return service.plan(body);}
}

