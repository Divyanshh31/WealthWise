package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.common.Problems;
import in.wealthwise.common.Audit;
import in.wealthwise.planning.Models;
import in.wealthwise.common.ScopeAccess;
import in.wealthwise.common.ScopeAccess.Scope;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Validator;
import jakarta.validation.ConstraintViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
@Transactional
public class FinanceService {
    final FinanceRepository repo;
    final ScopeAccess scopes;
    final Validator validator;
    final ObjectMapper json; final Audit audit;
    public FinanceService(FinanceRepository repo,ScopeAccess scopes,Validator validator,ObjectMapper json,Audit audit){
        this.repo=repo;this.scopes=scopes;this.validator=validator;this.json=json;this.audit=audit;
    }
    public static boolean shared(String scope){
        if("family".equals(scope))return true;
        if("personal".equals(scope))return false;
        throw new Problems.Failure(400,"INVALID_SCOPE");
    }
    public Entity resource(String path){
        try{return Entity.path(path);}catch(NoSuchElementException e){throw new Problems.Failure(404,"NOT_FOUND");}
    }
    public Payload parse(Entity entity,JsonNode input){
        if(input==null||!input.isObject())throw new Problems.Failure(400,"VALIDATION_FAILED");
        try {
            var body=json.readerFor(entity.type).with(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).<Payload>readValue(input);
            var violations=validator.validate(body);
            if(!violations.isEmpty())throw new ConstraintViolationException(violations);
            return body;
        }catch(java.io.IOException|IllegalArgumentException e){throw new Problems.Failure(400,"VALIDATION_FAILED");}
    }
    private void validate(Payload body){
        var violations=validator.validate(body);
        if(!violations.isEmpty())throw new ConstraintViolationException(violations);
    }
    private boolean validContribution(Scope s,Row row){
        return !(row.data() instanceof Contribution c)||repo.get(Entity.GOALS,s,c.goalId()).isPresent();
    }
    private void checkContribution(Scope s,Payload body){
        if(body instanceof Contribution c&&repo.get(Entity.GOALS,s,c.goalId()).isEmpty())throw new Problems.Failure(404,"GOAL_NOT_FOUND");
    }
    @Transactional(readOnly=true)
    public List<Row> list(Entity entity,UUID user,boolean shared){
        var s=scopes.scope(user,shared,false);return repo.list(entity,s).stream().filter(r->validContribution(s,r)).toList();
    }
    private Row get(Entity entity,Scope s,UUID id){
        return repo.get(entity,s,id).filter(r->validContribution(s,r)).orElseThrow(()->new Problems.Failure(404,"NOT_FOUND"));
    }
    @Transactional(readOnly=true)
    public Row get(Entity entity,UUID user,boolean shared,UUID id){return get(entity,scopes.scope(user,shared,false),id);}
    private Row owned(Entity entity,Scope s,UUID id){
        Row r=get(entity,s,id);
        if(!r.ownerId().equals(s.owner()))throw new Problems.Failure(403,"NOT_RECORD_OWNER");
        return r;
    }
    private Payload normalize(Entity entity,Scope s,Payload body){
        validate(body);checkContribution(s,body);
        if(body instanceof Transaction tx){
            Category category=tx.kind()==TransactionKind.INCOME?Category.Income:tx.category();
            if(category==Category.Auto){var samples=new ArrayList<Map<String,Object>>(legacyLedger(s));samples.addAll(repo.labels(s));category=Category.valueOf(Models.classify(tx.description(),samples));}
            return new Transaction(tx.description(),tx.amount(),tx.currency(),tx.kind(),tx.date(),category);
        }
        return body;
    }
    public Row create(Entity entity,UUID user,boolean shared,Payload body){
        var s=scopes.scope(user,shared,true);return create(entity,s,body);
    }
    private Row create(Entity entity,Scope s,Payload body){
        UUID id=UUID.randomUUID();Payload normalized=normalize(entity,s,body);validateTrade(s,null,normalized);repo.insert(entity,s,id,normalized);return get(entity,s,id);
    }
    public Row update(Entity entity,UUID user,boolean shared,UUID id,long version,Payload body){
        var s=scopes.scope(user,shared,true);Row old=owned(entity,s,id);Payload normalized=normalize(entity,s,body);validateTrade(s,id,normalized);
        if(repo.update(entity,s,id,version,normalized)!=1)throw new Problems.Failure(409,"VERSION_CONFLICT");
        if(old.data() instanceof Transaction before&&normalized instanceof Transaction after&&before.category()!=after.category())repo.label(s,id,after);
        return get(entity,s,id);
    }
    public void delete(Entity entity,UUID user,boolean shared,UUID id){
        var s=scopes.scope(user,shared,true);owned(entity,s,id);if(repo.delete(entity,s,id)!=1)throw new Problems.Failure(404,"NOT_FOUND");
    }
    public Row move(Entity entity,UUID user,boolean current,UUID id,boolean shared,Long version){
        var source=scopes.scope(user,current,true);Row old=owned(entity,source,id);
        var target=scopes.scope(user,shared,true);
        long lock=version==null?old.version():version;
        if(lock!=old.version())throw new Problems.Failure(409,"VERSION_CONFLICT");
        if(Objects.equals(source.family(),target.family()))return old;
        checkContribution(target,old.data());
        if(entity==Entity.GOALS&&repo.goalHasOtherContributions(id,source))throw new Problems.Failure(409,"GOAL_SHARED_CONTRIBUTIONS");
        if(repo.share(entity,source,id,target.family(),lock)!=1)throw new Problems.Failure(409,"VERSION_CONFLICT");
        if(entity==Entity.GOALS)repo.moveContributions(id,source,target.family());
        if(entity==Entity.TRANSACTIONS)repo.moveLabel(id,source,target.family());
        audit.log(user,shared?"SHARE":"UNSHARE",id);
        return get(entity,target,id);
    }
    public int batch(UUID user,boolean shared,Collection<Transaction> rows,boolean deduplicate){
        Scope s=scopes.scope(user,shared,true);int count=0;
        for(Transaction tx:rows){validate(tx);if(!deduplicate||!repo.duplicate(s,tx)){create(Entity.TRANSACTIONS,s,tx);count++;}}
        return count;
    }
    public static Entity legacyKind(String kind){
        return switch(kind){case "goal"->Entity.GOALS;case "payment"->Entity.CONTRIBUTIONS;case "budget"->Entity.BUDGETS;case "loan"->Entity.LOANS;case "card"->Entity.CARDS;case "trade"->Entity.TRADES;case "quote"->Entity.QUOTES;case "rate"->Entity.RATES;default->throw new Problems.Failure(400,"VALIDATION_FAILED");};
    }
    public static String legacyKind(Entity entity){
        return switch(entity){case GOALS->"goal";case CONTRIBUTIONS->"payment";case BUDGETS->"budget";case LOANS->"loan";case CARDS->"card";case TRADES->"trade";case QUOTES->"quote";case RATES->"rate";default->throw new IllegalArgumentException();};
    }
    public Row legacyAdd(UUID user,boolean shared,String kind,JsonNode data){
        if(data==null||!data.isObject())throw new Problems.Failure(400,"VALIDATION_FAILED");
        ObjectNode n=data.deepCopy();
        if(kind.equals("payment"))n.set("goalId",n.remove("name"));
        if(kind.equals("rate")){
            n.set("currency",n.remove("name"));n.set("rate",n.remove("amount"));n.set("asOf",n.remove("date"));n.put("source","Manual");
        }
        var entity=legacyKind(kind);return create(entity,user,shared,parse(entity,n));
    }
    public JsonNode toLegacy(Payload body){
        if(body instanceof Rate rate)return json.createObjectNode().put("name",rate.currency().name()).put("amount",rate.rate()).put("date",rate.asOf().toString());
        if(body instanceof Contribution c)return json.createObjectNode().put("name",c.goalId().toString()).put("amount",c.amount());
        return json.valueToTree(body);
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> legacyItems(UUID user,boolean shared){
        var result=new ArrayList<Map<String,Object>>();
        for(var e:Entity.values())if(e!=Entity.TRANSACTIONS)for(Row r:list(e,user,shared)){
            var row=new LinkedHashMap<String,Object>();
            row.put("id",r.id());row.put("owner_id",r.ownerId());row.put("kind",legacyKind(e));row.put("data",toLegacy(r.data()));result.add(row);
        }
        return result;
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> legacyLedger(UUID user,boolean shared){return legacyLedger(scopes.scope(user,shared,false));}
    private List<Map<String,Object>> legacyLedger(Scope s){
        return repo.list(Entity.TRANSACTIONS,s).stream().map(r->{
            var t=(Transaction)r.data();
            return Map.<String,Object>of("id",r.id(),"owner_id",r.ownerId(),"description",t.description(),"amount",t.amount(),"currency",t.currency().name(),"kind",t.kind().name(),"booked_on",t.date().toString(),"category",t.category().name());
        }).toList();
    }
    public void legacyDelete(UUID user,boolean transactions,UUID id){
        for(Entity e:Entity.values())if((e==Entity.TRANSACTIONS)==transactions){
            var found=repo.owned(e,user,id);
            if(found.isPresent()){delete(e,user,found.get().family()!=null,id);return;}
        }
        throw new Problems.Failure(400,"VALIDATION_FAILED");
    }
    public void legacyMove(UUID user,boolean transactions,UUID id,boolean shared){
        for(Entity e:Entity.values())if((e==Entity.TRANSACTIONS)==transactions){
            var found=repo.owned(e,user,id);
            if(found.isPresent()){move(e,user,found.get().family()!=null,id,shared,null);return;}
        }
        throw new Problems.Failure(400,"VALIDATION_FAILED");
    }
    @Transactional(readOnly=true) public TransactionQueries.Page search(UUID user,boolean shared,TransactionQueries.Query query){return repo.search(scopes.scope(user,shared,false),query);}
    private void validateTrade(Scope scope,UUID replacing,Payload body){
        if(!(body instanceof Trade trade))return;
        var rows=new ArrayList<Row>(repo.list(Entity.TRADES,scope));rows.removeIf(r->r.id().equals(replacing));
        rows.add(new Row(UUID.randomUUID(),scope.owner(),scope.family(),java.time.Instant.now(),java.time.Instant.now(),0,trade));
        rows.sort(Comparator.comparing((Row r)->((Trade)r.data()).date()).thenComparing(Row::createdAt).thenComparing(Row::id));
        var amounts=new HashMap<String,java.math.BigDecimal>();for(Row r:rows){
            Trade t=(Trade)r.data();
            var qty=amounts.merge(t.name(),t.side()==Side.Buy?t.qty():t.qty().negate(),java.math.BigDecimal::add);
            if(qty.signum()<0&&t.name().equals(trade.name()))throw new Problems.Failure(400,"INSUFFICIENT_UNITS");
        }
    }

}