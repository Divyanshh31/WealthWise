package in.wealthwise.finance;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.sql.*;
import java.time.*;
import java.util.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

public final class FinanceTypes {
    private FinanceTypes(){}
    public enum Currency { INR,USD,GBP,EUR,JPY,AED,CAD,AUD }
    public enum TransactionKind { INCOME,EXPENSE }
    public enum Category { Housing,Food,Shopping,Transport,Bills,Other,Income,Auto }
    public enum Side { Buy,Sell }
    public interface Payload { @JsonIgnore Object[] values(); }
    public record Row(UUID id,UUID ownerId,UUID family,Instant createdAt,Instant updatedAt,long version,Payload data){}
    public record Transaction(@NotBlank @Size(max=120) String description, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull Currency currency, @NotNull TransactionKind kind, @NotNull LocalDate date, @NotNull Category category) implements Payload {
        public Object[] values(){return new Object[]{description.strip(),amount,currency.name(),kind.name(),date,category.name()};}
        @AssertTrue @JsonIgnore public boolean isPrecisionValid(){return currency!=Currency.JPY||amount==null||amount.stripTrailingZeros().scale()<=0;}
    }
    public record Goal(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull @PositiveOrZero @Digits(integer=16,fraction=2) BigDecimal saved, @NotNull @PositiveOrZero @Digits(integer=16,fraction=2) BigDecimal extra) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,saved,extra};}

    }
    public record Contribution(@NotNull UUID goalId, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount) implements Payload {
        public Object[] values(){return new Object[]{goalId,amount};}

    }
    public record Budget(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=4) BigDecimal threshold, @NotNull YearMonth date) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,threshold,date.atDay(1)};}

    }
    public record Loan(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=6) BigDecimal rate, @NotNull @Min(1) @Max(600) Integer months, @NotNull LocalDate date) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,rate,months,date};}

    }
    public record Card(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal limit, @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=6) BigDecimal rate, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal payment, @NotNull LocalDate date) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,limit,rate,payment,date};}

    }
    public record Trade(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull Side side, @NotNull @Positive @Digits(integer=10,fraction=8) BigDecimal qty, @NotNull LocalDate date) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,side.name(),qty,date};}

    }
    public record Quote(@NotBlank @Size(max=200) String name, @NotNull @Positive @Digits(integer=16,fraction=2) BigDecimal amount, @NotNull LocalDate date) implements Payload {
        public Object[] values(){return new Object[]{name.strip(),amount,date};}

    }
    public record Rate(@NotNull Currency currency, @NotNull @Positive @Digits(integer=10,fraction=8) BigDecimal rate, @NotBlank @Size(max=120) String source, @NotNull LocalDate asOf) implements Payload {
        public Object[] values(){return new Object[]{currency.name(),rate,source.strip(),asOf};}

    }
    public enum Entity {
        TRANSACTIONS("transactions","ledger", "description,amount,currency,kind,booked_on,category",Transaction.class),
        GOALS("goals","goals", "name,amount,saved,extra",Goal.class),
        CONTRIBUTIONS("goal-contributions","goal_contributions", "goal_id,amount",Contribution.class),
        BUDGETS("budgets","budgets", "name,amount,threshold,budget_month",Budget.class),
        LOANS("loans","loans", "name,amount,rate,months,due_date",Loan.class),
        CARDS("cards","credit_cards", "name,amount,credit_limit,rate,payment,due_date",Card.class),
        TRADES("trades","trades", "name,amount,side,qty,trade_date",Trade.class),
        QUOTES("quotes","price_quotes", "name,amount,as_of",Quote.class),
        RATES("exchange-rates","exchange_rates", "currency,rate,source,as_of",Rate.class);
        public final String path,table,columns;
        public final Class<? extends Payload> type;
        Entity(String path,String table,String columns,Class<? extends Payload> type){this.path=path;this.table=table;this.columns=columns;this.type=type;}
        public static Entity path(String path){return Arrays.stream(values()).filter(e->e.path.equals(path)).findFirst().orElseThrow(()->new java.util.NoSuchElementException("Unknown resource"));}
        public Payload read(ResultSet r)throws SQLException {
            return switch(this){
                case TRANSACTIONS -> new Transaction(r.getString("description"),r.getBigDecimal("amount"),Currency.valueOf(r.getString("currency")),TransactionKind.valueOf(r.getString("kind")),r.getObject("booked_on",LocalDate.class),Category.valueOf(r.getString("category")));
                case GOALS -> new Goal(r.getString("name"),r.getBigDecimal("amount"),r.getBigDecimal("saved"),r.getBigDecimal("extra"));
                case CONTRIBUTIONS -> new Contribution(r.getObject("goal_id",UUID.class),r.getBigDecimal("amount"));
                case BUDGETS -> new Budget(r.getString("name"),r.getBigDecimal("amount"),r.getBigDecimal("threshold"),YearMonth.from(r.getObject("budget_month",LocalDate.class)));
                case LOANS -> new Loan(r.getString("name"),r.getBigDecimal("amount"),r.getBigDecimal("rate"),r.getObject("months",Integer.class),r.getObject("due_date",LocalDate.class));
                case CARDS -> new Card(r.getString("name"),r.getBigDecimal("amount"),r.getBigDecimal("credit_limit"),r.getBigDecimal("rate"),r.getBigDecimal("payment"),r.getObject("due_date",LocalDate.class));
                case TRADES -> new Trade(r.getString("name"),r.getBigDecimal("amount"),Side.valueOf(r.getString("side")),r.getBigDecimal("qty"),r.getObject("trade_date",LocalDate.class));
                case QUOTES -> new Quote(r.getString("name"),r.getBigDecimal("amount"),r.getObject("as_of",LocalDate.class));
                case RATES -> new Rate(Currency.valueOf(r.getString("currency")),r.getBigDecimal("rate"),r.getString("source"),r.getObject("as_of",LocalDate.class));
            };
        }
    }
}

