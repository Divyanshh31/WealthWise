package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;
import in.wealthwise.common.Problems;
public final class TransactionQueries {
    private TransactionQueries(){}
    public enum Sort {
        DATE_DESC("booked_on",false),DATE_ASC("booked_on",true),AMOUNT_DESC("amount",false),AMOUNT_ASC("amount",true),DESCRIPTION_ASC("description",true),DESCRIPTION_DESC("description",false);
        final String column; final boolean asc;
        Sort(String column,boolean asc){this.column=column;this.asc=asc;}
        public static Sort parse(String raw){try{return valueOf(raw.toUpperCase(Locale.ROOT));}catch(Exception e){throw new Problems.Failure(400,"INVALID_SORT");}}
        Object parseKey(String raw){return switch(column){case "booked_on"->LocalDate.parse(raw);case "amount"->new BigDecimal(raw);default->raw;};}
        String key(Transaction t){return switch(column){case "booked_on"->t.date().toString();case "amount"->t.amount().toPlainString();default->t.description();};}
    }
    public record Query(LocalDate from,LocalDate to,Category category,TransactionKind kind,FinanceTypes.Currency currency,String q,Sort sort,String cursor,int size){
        public Query {if(size<1||size>100||(from!=null&&to!=null&&from.isAfter(to))||(q!=null&&q.length()>120))throw new Problems.Failure(400,"INVALID_FILTER");}
    }
    public record Cursor(Object value,UUID id){}
    public record Page(List<Row> items,String nextCursor){}
    static Cursor cursor(Query q){
        if(q.cursor()==null||q.cursor().isBlank())return null;
        try{
            String[] values=new String(Base64.getUrlDecoder().decode(q.cursor()),StandardCharsets.UTF_8).split("\\|",3);
            if(values.length!=3||!values[0].equals(q.sort().name()))throw new IllegalArgumentException();
            return new Cursor(q.sort().parseKey(new String(Base64.getUrlDecoder().decode(values[1]),StandardCharsets.UTF_8)),UUID.fromString(values[2]));
        }catch(Exception e){throw new Problems.Failure(400,"INVALID_CURSOR");}
    }
    static String next(Query query,Row row){
        String key=Base64.getUrlEncoder().withoutPadding().encodeToString(query.sort().key((Transaction)row.data()).getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString((query.sort().name()+"|"+key+"|"+row.id()).getBytes(StandardCharsets.UTF_8));
    }
}

