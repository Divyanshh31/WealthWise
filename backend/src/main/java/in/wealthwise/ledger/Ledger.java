package in.wealthwise.ledger;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import in.wealthwise.finance.FinanceService;
import in.wealthwise.finance.FinanceTypes;
import in.wealthwise.finance.FinanceTypes.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Ledger {
    private final LedgerService service;

    Ledger(LedgerService service){this.service=service;}
    public enum Unit { INR, USD, GBP, EUR, JPY, AED, CAD, AUD }
    public enum Kind { INCOME, EXPENSE }
    public record Entry(@NotBlank @Size(max=120) String description,
                 @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount,
                 @NotNull Unit currency, @NotNull Kind kind, @NotNull LocalDate date) {
        @AssertTrue @com.fasterxml.jackson.annotation.JsonIgnore public boolean isPrecisionValid() {
            return currency != Unit.JPY || amount == null || amount.stripTrailingZeros().scale() <= 0;
        }
    }
    public static Transaction typed(Entry e,String category){
        return new Transaction(e.description(),e.amount(),FinanceTypes.Currency.valueOf(e.currency().name()),TransactionKind.valueOf(e.kind().name()),e.date(),Category.valueOf(category));
    }
    @PostMapping("/transactions")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String,UUID> add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Entry e) {
        return Map.of("id",service.add(UUID.fromString(jwt.getSubject()),e));
    }
    @GetMapping("/transactions")
    List<Map<String,Object>> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(UUID.fromString(jwt.getSubject()));
    }
    @GetMapping("/summary")
    List<Map<String,Object>> summary(@AuthenticationPrincipal Jwt jwt,@RequestParam YearMonth month) {
        return service.summary(UUID.fromString(jwt.getSubject()),month);
    }
}