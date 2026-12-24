package in.wealthwise.documents;
import in.wealthwise.common.Problems;
import in.wealthwise.finance.FinanceService;
import in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.ledger.Ledger;
import java.util.*;
import java.math.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
@Service
public class StatementService {
    final DocumentTextExtractor extractor;final FinanceService finance;
    private final List<StatementParser> parsers=List.of(new StatementParsers.SyntheticB(),new StatementParsers.SyntheticA(),new StatementParsers.Generic());
    public StatementService(DocumentTextExtractor extractor,FinanceService finance){this.extractor=extractor;this.finance=finance;}
    private record Key(java.time.LocalDate date,String description,BigDecimal amount,String currency,String kind){}
    private Key key(Ledger.Entry e){return new Key(e.date(),e.description().strip(),e.amount().stripTrailingZeros(),e.currency().name(),e.kind().name());}
    private Key key(Transaction t){return new Key(t.date(),t.description().strip(),t.amount().stripTrailingZeros(),t.currency().name(),t.kind().name());}
    public record Reason(int line,Integer entryIndex,String reason){}
    public record Reconciliation(BigDecimal opening,BigDecimal closing,BigDecimal calculatedClosing,Boolean matched){}
    public record Preview(List<Ledger.Entry> entries,List<Integer> invalid,List<Reason> rows,Reconciliation reconciliation,String parser){}
    @Transactional(readOnly=true) public Preview preview(UUID user,boolean shared,MultipartFile file){
        var lines=String.join("\n",extractor.pages(file)).lines().limit(502).toList();
        if(lines.size()>501)throw new Problems.Failure(400,"TOO_MANY_ROWS");
        var parser=parsers.stream().filter(p->p.supports(lines)).findFirst().orElseThrow();
        var parsed=parser.parse(lines);
        Set<Key> known=new HashSet<>(),seen=new HashSet<>();
        for(Row row:finance.list(Entity.TRANSACTIONS,user,shared))if(row.ownerId().equals(user))known.add(key((Transaction)row.data()));
        var entries=new ArrayList<Ledger.Entry>();var invalid=new ArrayList<Integer>();var reasons=new ArrayList<Reason>();
        for(var row:parsed.rows()){
            if(row.entry()==null){invalid.add(row.line());reasons.add(new Reason(row.line(),null,row.error()));continue;}
            Key k=key(row.entry());String reason=known.contains(k)?"DUPLICATE_EXISTING":!seen.add(k)?"DUPLICATE_IN_FILE":"VALID";
            reasons.add(new Reason(row.line(),entries.size(),reason));entries.add(row.entry());
        }
        Reconciliation recon=null;
        if(parsed.opening()!=null&&parsed.closing()!=null&&invalid.isEmpty()){
            BigDecimal net=entries.stream().map(e->e.kind()==Ledger.Kind.INCOME?e.amount():e.amount().negate()).reduce(BigDecimal.ZERO,BigDecimal::add);
            BigDecimal calculated=parsed.opening().add(net);recon=new Reconciliation(parsed.opening(),parsed.closing(),calculated,calculated.compareTo(parsed.closing())==0);
        }
        return new Preview(entries,invalid,reasons,recon,parser.getClass().getSimpleName());
    }
}

