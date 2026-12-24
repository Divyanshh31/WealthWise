package in.wealthwise.common;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;

import in.wealthwise.finance.FinanceService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api")
public class LegacyWorkspaceController {
    final FinanceService finance;final Workspace ws;
    public LegacyWorkspaceController(FinanceService finance,Workspace ws){this.finance=finance;this.ws=ws;}
    record Row(@Valid @NotNull Ledger.Entry entry,@NotNull @Pattern(regexp="Housing|Food|Shopping|Transport|Bills|Other|Income|Auto") String category){}
    record Batch(@NotEmpty @Size(max=500) List<@Valid @NotNull Row> rows,boolean shared,boolean deduplicate){}
    record Item(@NotNull @Pattern(regexp="goal|budget|loan|card|trade|quote|payment|rate") String kind,@NotNull JsonNode data,boolean shared){}
    @GetMapping("/workspace") Map<String,Object> data(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared){return ws.data(Workspace.user(auth),shared);}
    @PostMapping("/ledger") int save(@AuthenticationPrincipal Jwt auth,@Valid @RequestBody Batch body){
        return finance.batch(Workspace.user(auth),body.shared(),body.rows().stream().map(r->Ledger.typed(r.entry(),r.category())).toList(),body.deduplicate());
    }
    @PostMapping("/items") UUID add(@AuthenticationPrincipal Jwt auth,@Valid @RequestBody Item item){return finance.legacyAdd(Workspace.user(auth),item.shared(),item.kind(),item.data()).id();}
    @DeleteMapping("/records/{type}/{id}") void delete(@AuthenticationPrincipal Jwt auth,@PathVariable String type,@PathVariable UUID id){ws.delete(auth,type,id);}
    @PutMapping("/records/{type}/{id}") void share(@AuthenticationPrincipal Jwt auth,@PathVariable String type,@PathVariable UUID id,@RequestParam boolean shared){ws.share(Workspace.user(auth),type,id,shared);}
}

