package in.wealthwise.common;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;

import com.fasterxml.jackson.databind.*;
import in.wealthwise.finance.FinanceService;
import in.wealthwise.documents.DocumentRepository;
import in.wealthwise.common.ScopeAccess;
import java.util.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service @Transactional
public class Workspace {
    final FinanceService finance;final DocumentRepository docs;final ScopeAccess scopes;final Audit audit;
    public Workspace(FinanceService finance,DocumentRepository docs,ScopeAccess scopes,Audit audit){this.finance=finance;this.docs=docs;this.scopes=scopes;this.audit=audit;}
    public static UUID user(Jwt auth){return UUID.fromString(auth.getSubject());}
    public static void require(boolean ok){if(!ok)throw new ResponseStatusException(BAD_REQUEST);}
    public UUID family(UUID me){return scopes.family(me,false);}
    public List<Map<String,Object>> ledger(UUID me,boolean shared){return finance.legacyLedger(me,shared);}
    public List<Map<String,Object>> items(UUID me,boolean shared){
        var rows=new ArrayList<>(finance.legacyItems(me,shared));rows.addAll(docs.pages(scopes.scope(me,shared,false)));return rows;
    }
    public Map<String,Object> data(UUID me,boolean shared){
        var rows=ledger(me,shared);var records=items(me,shared);
        return Map.of("ledger",rows,"items",records.stream().filter(x->!x.get("kind").equals("page")).toList(),
            "insights",Models.analyze(rows),"documents",records.stream().filter(x->x.get("kind").equals("page"))
                .map(x->((JsonNode)x.get("data")).path("name").asText()).distinct().toList());
    }
    public UUID insert(UUID me,boolean shared,String kind,JsonNode data){
        if(!"page".equals(kind))return finance.legacyAdd(me,shared,kind,data).id();
        return docs.insert(scopes.scope(me,shared,true),data.get("name").asText(),data.get("page").asInt(),data.get("text").asText());
    }
    public void delete(Jwt auth,String type,UUID id){
        require(type.equals("ledger")||type.equals("items"));
        if(type.equals("items")&&docs.deleteOwned(user(auth),id)){audit.log(user(auth),"DOCUMENT_DELETED",id);return;}
        finance.legacyDelete(user(auth),type.equals("ledger"),id);
    }
    public void share(UUID me,String type,UUID id,boolean shared){
        require(type.equals("ledger")||type.equals("items"));
        finance.legacyMove(me,type.equals("ledger"),id,shared);

    }
}

