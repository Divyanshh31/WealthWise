package in.wealthwise.documents;
import in.wealthwise.ledger.Ledger;
import java.util.*;
import java.math.BigDecimal;
public interface StatementParser {
    record Parsed(int line,Ledger.Entry entry,String error){}
    record ParsedStatement(List<Parsed> rows,BigDecimal opening,BigDecimal closing){}
    boolean supports(List<String> lines);
    ParsedStatement parse(List<String> lines);
}

