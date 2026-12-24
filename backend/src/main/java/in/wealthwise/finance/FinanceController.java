package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.common.Problems;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.time.LocalDate;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/{resource:transactions|goals|goal-contributions|budgets|loans|cards|trades|quotes|exchange-rates}")
public class FinanceController {
    private final FinanceService service;
    public FinanceController(FinanceService service){this.service=service;}
    private UUID user(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    private boolean shared(String scope){return FinanceService.shared(scope);}
    public record Move(@NotNull @Pattern(regexp="personal|family") String scope,Long version){}
    @GetMapping
    public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@RequestParam(defaultValue="personal") String scope,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,@RequestParam(required=false) Category category,@RequestParam(required=false) TransactionKind kind,@RequestParam(required=false) FinanceTypes.Currency currency,@RequestParam(required=false) String q,@RequestParam(defaultValue="date_desc") String sort,@RequestParam(required=false) String cursor,@RequestParam(defaultValue="50") int size){
        if("transactions".equals(resource))return service.search(user(jwt),shared(scope),new TransactionQueries.Query(from,to,category,kind,currency,q,TransactionQueries.Sort.parse(sort),cursor,size));
        return service.list(service.resource(resource),user(jwt),shared(scope));
    }
    @GetMapping("/{id}")
    public ResponseEntity<Row> get(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope){
        var row=service.get(service.resource(resource),user(jwt),shared(scope),id);
        return ResponseEntity.ok().eTag(Long.toString(row.version())).body(row);
    }
    @PostMapping
    public ResponseEntity<Row> create(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@RequestParam(defaultValue="personal") String scope,@RequestBody JsonNode input){
        var entity=service.resource(resource);var row=service.create(entity,user(jwt),shared(scope),service.parse(entity,input));
        return ResponseEntity.status(HttpStatus.CREATED).eTag(Long.toString(row.version())).body(row);
    }
    private long version(String match,Long fallback){
        if(match==null&&fallback!=null&&fallback>=0)return fallback;
        if(match==null)throw new Problems.Failure(400,"VERSION_REQUIRED");
        try{String n=match.strip();if(n.startsWith("\"")&&n.endsWith("\""))n=n.substring(1,n.length()-1);long v=Long.parseLong(n);if(v<0)throw new NumberFormatException();return v;}
        catch(NumberFormatException e){throw new Problems.Failure(400,"INVALID_VERSION");}
    }
    @PutMapping("/{id}")
    public ResponseEntity<Row> update(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope,@RequestHeader(value="If-Match",required=false) String match,@RequestBody JsonNode input){
        var entity=service.resource(resource);
        if(!input.isObject())throw new Problems.Failure(400,"VALIDATION_FAILED");
        ObjectNode body=input.deepCopy();JsonNode v=body.remove("version");Long number=v==null?null:v.canConvertToLong()&&v.isIntegralNumber()?v.longValue():-1L;
        Row row=service.update(entity,user(jwt),shared(scope),id,version(match,number),service.parse(entity,body));
        return ResponseEntity.ok().eTag(Long.toString(row.version())).body(row);
    }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope){
        service.delete(service.resource(resource),user(jwt),shared(scope),id);
    }
    @PatchMapping("/{id}/scope")
    public ResponseEntity<Row> move(@AuthenticationPrincipal Jwt jwt,@PathVariable String resource,@PathVariable UUID id,@RequestParam(defaultValue="personal") String scope,@RequestHeader(value="If-Match",required=false) String match,@Valid @RequestBody Move body){
        var row=service.move(service.resource(resource),user(jwt),shared(scope),id,shared(body.scope()),version(match,body.version()));
        return ResponseEntity.ok().eTag(Long.toString(row.version())).body(row);
    }
}

