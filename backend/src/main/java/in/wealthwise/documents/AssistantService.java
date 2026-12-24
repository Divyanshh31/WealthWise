package in.wealthwise.documents;
import in.wealthwise.auth.AuthLimits;
import in.wealthwise.common.*;
import in.wealthwise.finance.*;
import in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.finance.CurrencyService.Money;
import java.util.*;
import java.time.*;
import java.math.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssistantService {
    final AuthLimits limits;final Audit audit;final ScopeAccess scopes;final RetrievalService retrieval;final GroundingService grounding;
    final OllamaClient ollama;final LlamaCppClient llama;final ExtractiveClient extractive;final CalculationsService calculations;final FinanceService finance;final String preferred;
    public AssistantService(AuthLimits limits,Audit audit,ScopeAccess scopes,RetrievalService retrieval,GroundingService grounding,OllamaClient ollama,LlamaCppClient llama,ExtractiveClient extractive,CalculationsService calculations,FinanceService finance,@Value("${ww.ai.provider:auto}") String preferred){
        this.limits=limits;this.audit=audit;this.scopes=scopes;this.retrieval=retrieval;this.grounding=grounding;this.ollama=ollama;this.llama=llama;this.extractive=extractive;this.calculations=calculations;this.finance=finance;this.preferred=preferred;
    }
    public record Calculation(String label,Money value){}
    public record Reply(String answer,List<DocumentRepository.Chunk> hits,List<GroundingService.Citation> citations,List<GroundingService.Citation> verifiedCitations,
                        boolean insufficientEvidence,boolean unverifiedCitations,String provider,String retrievalMode,boolean vectorRequested,boolean vectorUsed,List<Calculation> calculationTable){}
    public Reply ask(UUID user,boolean shared,String question,String language,YearMonth month,String ip){
        if(question==null||question.isBlank()||question.length()>800)throw new Problems.Failure(400,"INVALID_QUESTION");
        if(!Set.of("en-IN","hi-IN","ta-IN","te-IN","bn-IN","mr-IN").contains(language))language="en-IN";
        scopes.scope(user,shared,false);limits.check("assistant-ask",ip,user.toString());
        if(month==null)month=YearMonth.now(ZoneId.of("Asia/Kolkata"));
        Reply personal=personal(user,shared,question,language,month);
        audit.log(user,"ASSISTANT_ASKED",shared?scopes.family(user,false):null);
        if(personal!=null)return personal;
        var found=retrieval.retrieve(user,shared,question);var excerpts=found.chunks();
        GroundingService.Answer checked=null;boolean rejected=false;
        if(!excerpts.isEmpty()){
            try{
                String prompt=grounding.prompt(question,language,excerpts);
                var candidates=new ArrayList<LlmClient>();
                if(("auto".equals(preferred)||"ollama".equals(preferred))&&ollama.available())candidates.add(ollama);
                if(("auto".equals(preferred)||"llama-cpp".equals(preferred))&&llama.available())candidates.add(llama);
                candidates.add(extractive);
                for(LlmClient client:candidates){
                    try{
                        var candidate=grounding.verify(client.answer(prompt,question,language,excerpts),excerpts);
                        rejected|=candidate.unverifiedCitations();
                        if(!candidate.insufficientEvidence()&&!candidate.unverifiedCitations()){checked=candidate;break;}
                        if(client==extractive)checked=candidate;
                    }catch(Exception e){/* bounded fallback to next configured local provider */}
                }
            }catch(Exception e){/* deterministic insufficient-evidence reply */}
        }
        if(checked==null)checked=new GroundingService.Answer("Insufficient evidence in the retrieved excerpts.",List.of(),true,rejected,"extractive");
        return new Reply(checked.answer(),excerpts,checked.verifiedCitations(),checked.verifiedCitations(),checked.insufficientEvidence(),rejected||checked.unverifiedCitations(),checked.provider(),found.mode(),found.vectorRequested(),found.vectorUsed(),List.of());
    }
    private Reply personal(UUID user,boolean shared,String question,String language,YearMonth month){
        String q=question.toLowerCase(Locale.ROOT);
        if(q.matches("(?s).*(agreement|clause|prepayment|penalty|document|interest rate|समझौता|दंड|ब्याज दर).*"))return null;
        boolean hindi=language.equals("hi-IN")||q.matches("(?s).*[\u0900-\u097f].*");
        String kind=null;
        if(q.matches("(?s).*(largest|most expense|सबसे बड़ा|सबसे ज्यादा).*"))kind="largest";
        else if(q.matches("(?s).*(emi|monthly payments|loan payment|किस्त|ईएमआई).*"))kind="debt";
        else if(q.matches("(?s).*(budget|बजट).*"))kind="budget";
        else if(q.matches("(?s).*(goal|लक्ष्य).*"))kind="goal";
        else if(q.matches("(?s).*(after payments|free cash|savings|बचत).*"))kind="free";
        else if(q.matches("(?s).*(income|आय|कमाई).*"))kind="income";
        else if(q.matches("(?s).*(spend|spent|expense|खर्च).*"))kind="expenses";
        else if(q.matches("(?s).*(balance|शेष).*"))kind="balance";
        if(kind==null)return null;
        var d=calculations.dashboard(user,shared,month,3,null);List<Calculation> table=new ArrayList<>();
        switch(kind){
            case "income"->table.add(new Calculation(hindi?"आय":"Income",d.selected().income()));
            case "expenses"->{
                String category=Arrays.stream(Category.values()).map(Enum::name).filter(x->q.contains(x.toLowerCase(Locale.ROOT))&&d.selected().categories().containsKey(x)).findFirst().orElse(null);
                if(category!=null)table.add(new Calculation(category,d.selected().categories().get(category)));else table.add(new Calculation(hindi?"खर्च":"Expenses",d.selected().expenses()));
            }
            case "balance"->table.add(new Calculation(hindi?"शेष":"Balance",d.selected().balance()));
            case "free"->table.add(new Calculation(hindi?"भुगतान के बाद":"After payments",d.freeCashFlow()));
            case "debt"->table.add(new Calculation(hindi?"मासिक किस्त":"Monthly payments",d.debtPayments()));
            case "budget"->{for(var b:d.budgets()){table.add(new Calculation(b.name()+" spent",b.spent()));table.add(new Calculation(b.name()+" limit",b.limit()));}}
            case "goal"->{for(var g:d.goals()){table.add(new Calculation(g.name()+" saved",g.saved()));table.add(new Calculation(g.name()+" remaining",g.remaining()));}}
            case "largest"->{
                var candidates=finance.list(Entity.TRANSACTIONS,user,shared).stream().filter(r->r.data() instanceof Transaction t&&t.kind()==TransactionKind.EXPENSE&&YearMonth.from(t.date()).equals(month)).toList();
                if(candidates.stream().anyMatch(r->!d.transactionAmounts().get(r.id().toString()).combinedAvailable())){table.add(new Calculation("Largest expense unavailable: missing rates",d.selected().expenses()));break;}
                var largest=candidates.stream().filter(r->d.transactionAmounts().get(r.id().toString()).combinedAvailable()).max(Comparator.comparing(r->d.transactionAmounts().get(r.id().toString()).amount()));
                largest.ifPresent(r->table.add(new Calculation(((Transaction)r.data()).description(),d.transactionAmounts().get(r.id().toString()))));
            }
        }
        boolean unavailable=table.isEmpty()||table.stream().anyMatch(c->!c.value().combinedAvailable());
        String answer=table.isEmpty()?(hindi?"कोई रिकॉर्ड नहीं":"No matching records"):String.join("; ",table.stream().map(c->c.label()+": "+(c.value().amount()==null?"Missing exchange rate":c.value().displayCurrency()+" "+c.value().amount().toPlainString())).toList());
        return new Reply(answer,List.of(),List.of(),List.of(),unavailable,false,"calculation","server-calculation",false,false,table);
    }
}

