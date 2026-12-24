package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.finance.FinanceTypes.Currency;
import static in.wealthwise.finance.CurrencyService.*;
import in.wealthwise.auth.AccountRepository;
import in.wealthwise.planning.Planning;
import in.wealthwise.common.Problems;
import java.util.*;
import java.math.*;
import java.time.*;
import java.util.stream.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional(readOnly=true)
public class CalculationsService {
    static final BigDecimal ZERO=BigDecimal.ZERO,ONE=BigDecimal.ONE,HUNDRED=new BigDecimal("100");
    static final MathContext MC=MathContext.DECIMAL128;
    final FinanceService finance;final CurrencyService currencies;final AccountRepository accounts;
    public CalculationsService(FinanceService finance,CurrencyService currencies,AccountRepository accounts){this.finance=finance;this.currencies=currencies;this.accounts=accounts;}
    public record Snapshot(List<Row> ledger,List<Row> goals,List<Row> contributions,List<Row> budgets,List<Row> loans,List<Row> cards,List<Row> trades,List<Row> quotes,RateProvider provider,Currency display){}
    public record MonthTotals(String month,Money income,Money expenses,Money net,Money balance,Map<String,Money> categories,Map<String,BigDecimal> categoryShares){}
    public record BudgetStatus(UUID id,String name,Money spent,Money limit,BigDecimal ratio,BigDecimal threshold,boolean alert){}
    public record GoalProjection(UUID id,String name,BigDecimal savedInr,BigDecimal remainingInr,BigDecimal amountInr,BigDecimal extraInr,BigDecimal progress,Long months,String projectedMonth,Money saved,Money remaining,Money amount){}
    public record DebtStatus(UUID id,String name,LocalDate date,BigDecimal amountInr,BigDecimal monthlyPaymentInr,int months,BigDecimal utilization,Money amount,Money payment){}
    public record Holding(String name,BigDecimal qty,BigDecimal cost,BigDecimal price,BigDecimal marketValue,BigDecimal realized,BigDecimal unrealized,LocalDate date,boolean invalid,Money displayedMarketValue,Money displayedCost,Money displayedRealized,Money displayedUnrealized,Money displayedPrice){}
    public record Portfolio(List<Holding> holdings,Money marketValue,Money costBasis,Money realized,Money unrealized,BigDecimal marketValueInr){}
    public record Dashboard(String month,Currency displayCurrency,MonthTotals selected,MonthTotals previous,List<MonthTotals> balanceSeries,Money netCashFlowChange,BigDecimal netChangeRatio,
        List<BudgetStatus> budgetAlerts,List<BudgetStatus> budgets,List<DebtStatus> upcomingDues,List<DebtStatus> debts,List<GoalProjection> goals,
        Portfolio portfolio,Money netWorth,Money debtTotal,Money debtPayments,Money freeCashFlow,BigDecimal debtToIncome,BigDecimal wellness,
        Money incomeInr,Money expensesInr,Map<String,Money> transactionAmounts,Map<Currency,Evidence> rates,boolean combinedAvailable){}
    private LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
    public Currency display(UUID user){return Currency.valueOf(accounts.me(user).get("currency").toString());}
    private Snapshot snapshot(UUID user,boolean shared,Currency target){
        return new Snapshot(finance.list(Entity.TRANSACTIONS,user,shared),finance.list(Entity.GOALS,user,shared),finance.list(Entity.CONTRIBUTIONS,user,shared),
            finance.list(Entity.BUDGETS,user,shared),finance.list(Entity.LOANS,user,shared),finance.list(Entity.CARDS,user,shared),
            finance.list(Entity.TRADES,user,shared),finance.list(Entity.QUOTES,user,shared),currencies.provider(user,shared),target==null?display(user):target);
    }
    private Value value(Transaction t,boolean signed){return new Value(signed&&t.kind()==TransactionKind.EXPENSE?t.amount().negate():t.amount(),t.currency(),t.date());}
    private Money total(List<Value> rows,Snapshot s){return currencies.total(rows,s.display,s.provider);}
    private Money inr(BigDecimal n,LocalDate date,Snapshot s){return currencies.convert(new Value(n,Currency.INR,date),s.display,s.provider);}
    private List<Transaction> transactions(Snapshot s){return s.ledger.stream().map(r->(Transaction)r.data()).toList();}
    private List<Transaction> month(Snapshot s,YearMonth month){return transactions(s).stream().filter(t->YearMonth.from(t.date()).equals(month)).toList();}
    private List<Value> values(List<Transaction> rows,TransactionKind kind,boolean signed){return rows.stream().filter(t->kind==null||t.kind()==kind).map(t->value(t,signed)).toList();}
    private MonthTotals month(Snapshot s,YearMonth month,boolean detail){
        var rows=month(s,month);var cats=new LinkedHashMap<String,Money>();
        for(Category category:Category.values())if(category!=Category.Auto&&category!=Category.Income)
            cats.put(category.name(),total(values(rows.stream().filter(t->t.category()==category).toList(),TransactionKind.EXPENSE,false),s));
        Money expenses=total(values(rows,TransactionKind.EXPENSE,false),s);var shares=new LinkedHashMap<String,BigDecimal>();cats.forEach((k,v)->{BigDecimal share=ratio(v.amount(),expenses.amount());if(share!=null)shares.put(k,share);});
        return new MonthTotals(month.toString(),total(values(rows,TransactionKind.INCOME,false),s),expenses,total(values(rows,null,true),s),
            total(values(transactions(s).stream().filter(t->!t.date().isAfter(month.atEndOfMonth())).toList(),null,true),s),cats,shares);
    }
    private BigDecimal ratio(BigDecimal n,BigDecimal d){return n==null||d==null||d.signum()==0?null:n.divide(d,MC);}
    private List<BudgetStatus> budgetStatus(Snapshot s,YearMonth month,MonthTotals t){
        var out=new ArrayList<BudgetStatus>();for(Row row:s.budgets){Budget b=(Budget)row.data();if(!b.date().equals(month))continue;
            Money spent=t.categories().get(b.name());if(spent==null)spent=total(List.of(),s);Money limit=inr(b.amount(),month.atEndOfMonth(),s);
            BigDecimal ratio=ratio(spent.amount(),limit.amount());out.add(new BudgetStatus(row.id(),b.name(),spent,limit,ratio,b.threshold(),ratio!=null&&ratio.multiply(HUNDRED).compareTo(b.threshold())>=0));
        }return out;
    }
    private GoalProjection goal(Snapshot s,Row r){
        Goal g=(Goal)r.data();BigDecimal actual=g.saved().add(s.contributions.stream().map(x->(Contribution)x.data()).filter(x->x.goalId().equals(r.id())).map(Contribution::amount).reduce(ZERO,BigDecimal::add));
        BigDecimal remaining=g.amount().subtract(actual).max(ZERO);Long months=remaining.signum()==0?0L:g.extra().signum()==0?null:remaining.divide(g.extra(),0,RoundingMode.CEILING).longValueExact();
        String projection=months==null||months>1200?null:YearMonth.from(today()).plusMonths(months).toString();
        return new GoalProjection(r.id(),g.name(),actual,remaining,g.amount(),g.extra(),ratio(actual,g.amount()),months,projection,inr(actual,today(),s),inr(remaining,today(),s),inr(g.amount(),today(),s));
    }
    private List<DebtStatus> debts(Snapshot s){
        var out=new ArrayList<DebtStatus>();
        for(Row row:s.loans){Loan l=(Loan)row.data();BigDecimal emi=Planning.emi(l.amount(),l.rate(),l.months());out.add(new DebtStatus(row.id(),l.name(),l.date(),l.amount(),emi,l.months(),null,inr(l.amount(),today(),s),inr(emi,today(),s)));}
        for(Row row:s.cards){Card c=(Card)row.data();out.add(new DebtStatus(row.id(),c.name(),c.date(),c.amount(),c.payment(),Planning.cardMonths(c.amount(),c.rate(),c.payment()),ratio(c.amount(),c.limit()),inr(c.amount(),today(),s),inr(c.payment(),today(),s)));}
        return out;
    }
    private static class Lot {String name;BigDecimal qty=ZERO,cost=ZERO,realized=ZERO,price=ZERO;LocalDate date;boolean invalid;}
    private Portfolio portfolio(Snapshot s){
        Map<String,Lot> map=new TreeMap<>();var entries=new ArrayList<Row>(s.trades);entries.addAll(s.quotes);
        entries.sort(Comparator.comparing((Row r)->r.data() instanceof Trade t?t.date():((Quote)r.data()).date()).thenComparing(Row::createdAt).thenComparing(Row::id));
        for(Row r:entries){
            String name=r.data() instanceof Trade t?t.name():((Quote)r.data()).name();Lot lot=map.computeIfAbsent(name,n->{Lot l=new Lot();l.name=n;return l;});
            if(r.data() instanceof Trade t){if(t.side()==Side.Buy){lot.qty=lot.qty.add(t.qty());lot.cost=lot.cost.add(t.amount().multiply(t.qty(),MC));}
                else if(t.qty().compareTo(lot.qty)>0){lot.invalid=true;}
                else{BigDecimal basis=lot.qty.signum()==0?ZERO:lot.cost.multiply(t.qty(),MC).divide(lot.qty,MC);lot.cost=lot.cost.subtract(basis);lot.qty=lot.qty.subtract(t.qty());lot.realized=lot.realized.add(t.qty().multiply(t.amount(),MC).subtract(basis));}
                lot.price=t.amount();lot.date=t.date();
            }else{Quote q=(Quote)r.data();lot.price=q.amount();lot.date=q.date();}
        }
        var holdings=new ArrayList<Holding>();BigDecimal market=ZERO,cost=ZERO,realized=ZERO,unrealized=ZERO;
        for(Lot l:map.values()){
            BigDecimal value=Planning.round(l.price.multiply(l.qty,MC)),basis=Planning.round(l.cost),done=Planning.round(l.realized),pnl=Planning.round(value.subtract(basis));
            market=market.add(value);cost=cost.add(basis);realized=realized.add(done);unrealized=unrealized.add(pnl);
            holdings.add(new Holding(l.name,l.qty,basis,l.price,value,done,pnl,l.date,l.invalid,inr(value,today(),s),inr(basis,today(),s),inr(done,today(),s),inr(pnl,today(),s),inr(l.price,today(),s)));
        }
        return new Portfolio(holdings,inr(market,today(),s),inr(cost,today(),s),inr(realized,today(),s),inr(unrealized,today(),s),market);
    }
    public Dashboard dashboard(UUID user,boolean shared,YearMonth month,int period,Currency target){
        if(!Set.of(3,6,12).contains(period))throw new Problems.Failure(400,"INVALID_PERIOD");
        Snapshot s=snapshot(user,shared,target);MonthTotals selected=month(s,month,true),previous=month(s,month.minusMonths(1),true);
        var series=new ArrayList<MonthTotals>();for(int i=period-1;i>=0;i--)series.add(month(s,month.minusMonths(i),false));
        var budgets=budgetStatus(s,month,selected);var debt=debts(s);var goals=s.goals.stream().map(r->goal(s,r)).toList();Portfolio portfolio=portfolio(s);
        BigDecimal totalDebt=debt.stream().map(DebtStatus::amountInr).reduce(ZERO,BigDecimal::add),payments=debt.stream().map(DebtStatus::monthlyPaymentInr).reduce(ZERO,BigDecimal::add);
        var monthTransactions=month(s,month);
        List<Value> change=new ArrayList<>(values(monthTransactions,null,true));change.addAll(values(month(s,month.minusMonths(1)),null,true).stream().map(v->new Value(v.amount().negate(),v.currency(),v.date())).toList());
        Money changeTotal=total(change,s);BigDecimal changeRatio=ratio(changeTotal.amount(),previous.net().amount()==null?null:previous.net().amount().abs());
        List<Value> free=new ArrayList<>(values(monthTransactions,null,true));free.add(new Value(payments.negate(),Currency.INR,month.atEndOfMonth()));
        List<Value> worth=new ArrayList<>(values(transactions(s).stream().filter(t->!t.date().isAfter(month.atEndOfMonth())).toList(),null,true));
        worth.add(new Value(portfolio.marketValueInr().subtract(totalDebt),Currency.INR,today()));
        Money paymentMoney=inr(payments,month.atEndOfMonth(),s);BigDecimal ratio=ratio(paymentMoney.amount(),selected.income().amount());Money freeCash=total(free,s);
        BigDecimal savings=ratio(freeCash.amount(),selected.income().amount());BigDecimal wellness=ratio==null||savings==null?null:savings.divide(new BigDecimal("0.2"),MC).max(ZERO).min(ONE).add(ONE.subtract(ratio).max(ZERO)).multiply(new BigDecimal("50"));
        var converted=new LinkedHashMap<String,Money>();for(var r:s.ledger){Transaction t=(Transaction)r.data();converted.put(r.id().toString(),currencies.convert(value(t,false),s.display,s.provider));}
        var rateMap=new EnumMap<Currency,Evidence>(Currency.class);for(Currency c:Currency.values())s.provider.rate(c,today()).ifPresent(e->rateMap.put(c,e));
        return new Dashboard(month.toString(),s.display,selected,previous,series,changeTotal,changeRatio,budgets.stream().filter(BudgetStatus::alert).toList(),budgets,
            debt.stream().filter(d->!d.date().isBefore(today())&&!d.date().isAfter(today().plusDays(30))).toList(),debt,goals,portfolio,total(worth,s),inr(totalDebt,today(),s),paymentMoney,freeCash,ratio,wellness,
            currencies.total(values(monthTransactions,TransactionKind.INCOME,false),Currency.INR,s.provider),currencies.total(values(monthTransactions,TransactionKind.EXPENSE,false),Currency.INR,s.provider),converted,rateMap,
            selected.balance().combinedAvailable()&&selected.income().combinedAvailable()&&selected.expenses().combinedAvailable());
    }
    public List<BudgetStatus> budgets(UUID user,boolean shared,YearMonth month,Currency target){var s=snapshot(user,shared,target);return budgetStatus(s,month,month(s,month,true));}
    public GoalProjection goal(UUID user,boolean shared,UUID id,Currency target){var s=snapshot(user,shared,target);return goal(s,finance.get(Entity.GOALS,user,shared,id));}
    public Map<String,Object> debtSchedule(UUID user,boolean shared,UUID id){var s=snapshot(user,shared,null);var d=debts(s).stream().filter(x->x.id().equals(id)).findFirst().orElseThrow(()->new Problems.Failure(404,"NOT_FOUND"));
        BigDecimal rate=s.loans.stream().filter(r->r.id().equals(id)).map(r->((Loan)r.data()).rate()).findFirst().orElseGet(()->s.cards.stream().filter(r->r.id().equals(id)).map(r->((Card)r.data()).rate()).findFirst().orElseThrow());
        var lines=s.cards.stream().anyMatch(r->r.id().equals(id))?Planning.fixedSchedule(d.amountInr(),rate,d.monthlyPaymentInr(),d.months()):Planning.schedule(d.amountInr(),rate,d.months());return Map.of("debt",d,"schedule",lines,"totalInterest",lines.stream().map(Planning.Line::interest).reduce(ZERO,BigDecimal::add),"displayCurrency",Currency.INR,"rateSource","Native INR","rateDate",today());}
    public Portfolio portfolio(UUID user,boolean shared,Currency target){return portfolio(snapshot(user,shared,target));}
}

