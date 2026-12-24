package in.wealthwise.ledger;
import in.wealthwise.finance.FinanceService;
import in.wealthwise.finance.FinanceTypes.Entity;
import java.time.YearMonth;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional
public class LedgerService {
    final FinanceService finance;final LedgerRepository repo;
    public LedgerService(FinanceService finance,LedgerRepository repo){this.finance=finance;this.repo=repo;}
    public UUID add(UUID user,Ledger.Entry entry){return finance.create(Entity.TRANSACTIONS,user,false,Ledger.typed(entry,"Other")).id();}
    public List<Map<String,Object>> list(UUID user){return finance.legacyLedger(user,false).stream().sorted(Comparator.comparing((Map<String,Object> r)->r.get("booked_on").toString()).reversed()).limit(100).map(r->{var row=new LinkedHashMap<>(r);row.remove("owner_id");row.remove("category");return (Map<String,Object>)row;}).toList();}
    public List<Map<String,Object>> summary(UUID user,YearMonth month){return repo.summary(user,month);}
}

