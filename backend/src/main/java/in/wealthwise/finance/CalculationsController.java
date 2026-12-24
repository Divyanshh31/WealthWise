package in.wealthwise.finance;
import in.wealthwise.finance.FinanceTypes.Currency;
import in.wealthwise.ledger.Ledger;
import in.wealthwise.ledger.Ledger.Entry;
import java.time.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1")
public class CalculationsController {
    final CalculationsService service;public CalculationsController(CalculationsService service){this.service=service;}
    UUID me(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    boolean shared(String scope){return FinanceService.shared(scope);}
    @GetMapping("/dashboard") public CalculationsService.Dashboard dashboard(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope,@RequestParam(required=false) YearMonth month,@RequestParam(defaultValue="6") int period,@RequestParam(required=false) Currency displayCurrency){return service.dashboard(me(jwt),shared(scope),month==null?YearMonth.now(ZoneId.of("Asia/Kolkata")):month,period,displayCurrency);}
    @GetMapping("/budgets/status") public List<CalculationsService.BudgetStatus> budgets(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope,@RequestParam YearMonth month,@RequestParam(required=false) Currency displayCurrency){return service.budgets(me(jwt),shared(scope),month,displayCurrency);}
    @GetMapping("/goals/{id}/projection") public CalculationsService.GoalProjection goal(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope,@RequestParam(required=false) Currency displayCurrency){return service.goal(me(jwt),shared(scope),id,displayCurrency);}
    @GetMapping("/debts/schedule/{id}") public Map<String,Object> schedule(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope){return service.debtSchedule(me(jwt),shared(scope),id);}
    @GetMapping("/portfolio") public CalculationsService.Portfolio portfolio(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="personal") String scope,@RequestParam(required=false) Currency displayCurrency){return service.portfolio(me(jwt),shared(scope),displayCurrency);}
    public record Preview(@jakarta.validation.constraints.NotNull @jakarta.validation.constraints.Size(max=500) List<@jakarta.validation.Valid @jakarta.validation.constraints.NotNull Entry> rows){}
    @PostMapping("/transactions/preview-totals") public Map<String,java.math.BigDecimal> preview(@AuthenticationPrincipal Jwt jwt,@jakarta.validation.Valid @RequestBody Preview body){
        var totals=new TreeMap<String,java.math.BigDecimal>();
        for(var r:body.rows())totals.merge(r.currency().name(),r.kind()==in.wealthwise.ledger.Ledger.Kind.INCOME?r.amount():r.amount().negate(),java.math.BigDecimal::add);
        return totals;
    }
}