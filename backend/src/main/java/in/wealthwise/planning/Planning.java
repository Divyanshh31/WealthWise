package in.wealthwise.planning;

import java.util.*;
import java.math.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Service;
import static in.wealthwise.common.Workspace.require;

@Service
public class Planning {
    public Planning(){Models.experiment(0,0,0);}
    public static final MathContext MC=MathContext.DECIMAL128;
    public static final BigDecimal ZERO=BigDecimal.ZERO;
    public static final BigDecimal ONE=BigDecimal.ONE;
    private static final BigDecimal YEAR=new BigDecimal("1200");
    private static final BigDecimal HUNDRED=new BigDecimal("100");
    public record Debt(@NotNull @Positive @DecimalMax("10000000000000") BigDecimal amount,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal rate,
        @Min(1) @Max(600) int months,@NotNull @PositiveOrZero BigDecimal payment){}
    public record GoalInput(@NotBlank @Size(max=200) String name,@NotNull @PositiveOrZero BigDecimal remaining,@NotNull @PositiveOrZero BigDecimal extra){}
    public record Scenario(@NotNull @DecimalMin("0") @DecimalMax("100000000000000") BigDecimal income,
        @NotNull @DecimalMin("0") @DecimalMax("100000000000000") BigDecimal expenses,
        @NotNull @DecimalMin("0") @DecimalMax("100000000000000") BigDecimal loan,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal rate,
        @Min(1) @Max(600) int months,@NotNull @PositiveOrZero BigDecimal loss,
        @Min(0) @Max(120) int lossMonths,@NotNull @DecimalMin("0") @DecimalMax("500") BigDecimal growth,
        @NotNull @PositiveOrZero BigDecimal extra,@NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal late,
        @NotNull @Size(max=150) List<@NotNull @Valid Debt> debts,@Size(max=150) List<@NotNull @Valid GoalInput> goals){}
    public record Line(int month,BigDecimal interest,BigDecimal principal,BigDecimal outstanding){}
    public record Strategy(int months,BigDecimal interest,boolean cleared){}
    public static BigDecimal round(BigDecimal d){return d.setScale(2,RoundingMode.HALF_EVEN);}
    public static BigDecimal ratio(BigDecimal a,BigDecimal b){return b.signum()==0?ZERO:a.divide(b,MC);}
    public static BigDecimal emi(BigDecimal p,BigDecimal rate,int n){
        if(n<1)throw new IllegalArgumentException("months");
        if(p.signum()==0)return round(ZERO);
        BigDecimal r=rate.divide(YEAR,MC);
        return round(r.signum()==0?p.divide(BigDecimal.valueOf(n),MC):p.multiply(r,MC).divide(ONE.subtract(ONE.divide(ONE.add(r).pow(n,MC),MC)),MC));
    }
    public static BigDecimal due(Debt d){return d.payment.signum()>0?round(d.payment):emi(d.amount,d.rate,d.months);}
    public static List<Line> schedule(BigDecimal p,BigDecimal rate,int months){
        var rows=new ArrayList<Line>();
        p=round(p);BigDecimal payment=emi(p,rate,months);BigDecimal r=rate.divide(YEAR,MC);
        for(int t=1;t<=months&&p.signum()>0;t++){
            BigDecimal interest=round(p.multiply(r,MC));
            BigDecimal principal=t==months?p:round(payment.subtract(interest)).min(p).max(ZERO);
            p=round(p.subtract(principal));rows.add(new Line(t,interest,principal,p));
        }
        return rows;
    }
    public static List<Line> fixedSchedule(BigDecimal p,BigDecimal rate,BigDecimal payment,int months){
        var rows=new ArrayList<Line>();p=round(p);var r=rate.divide(YEAR,MC);
        for(int i=1;i<=months&&p.signum()>0;i++){
            BigDecimal interest=round(p.multiply(r,MC));BigDecimal principal=payment.subtract(interest).min(p);
            p=round(p.subtract(principal));rows.add(new Line(i,interest,round(principal),p));
        }return rows;
    }
    public static Strategy strategy(List<Debt> debts,BigDecimal budget,boolean avalanche){
        var balance=debts.stream().map(d->round(d.amount)).toArray(BigDecimal[]::new);
        var order=new ArrayList<Integer>();for(int j=0;j<balance.length;j++)order.add(j);
        int m=0;BigDecimal cost=ZERO;
        while(m<600&&Arrays.stream(balance).reduce(ZERO,BigDecimal::add).signum()>0){
            m++;BigDecimal available=budget;
            for(int j:order){
                Debt d=debts.get(j);BigDecimal interest=round(balance[j].multiply(d.rate.divide(YEAR,MC),MC));
                balance[j]=balance[j].add(interest);cost=cost.add(interest);
                BigDecimal pay=balance[j].min(due(d));balance[j]=round(balance[j].subtract(pay));available=available.subtract(pay);
            }
            order.sort((a,b)->avalanche?debts.get(b).rate.compareTo(debts.get(a).rate):balance[a].compareTo(balance[b]));
            for(int j:order){
                BigDecimal paid=balance[j].min(available.max(ZERO));balance[j]=round(balance[j].subtract(paid));available=available.subtract(paid);
            }
            if(Arrays.stream(balance).reduce(ZERO,BigDecimal::add).compareTo(new BigDecimal("10000000000000000"))>0)break;
        }
        return new Strategy(m,round(cost),Arrays.stream(balance).reduce(ZERO,BigDecimal::add).signum()==0);
    }
    public static int cardMonths(BigDecimal balance,BigDecimal rate,BigDecimal payment){
        if(payment.signum()<=0)return 600;BigDecimal r=rate.divide(YEAR,MC),b=round(balance);
        for(int n=1;n<=600;n++){
            b=round(b.add(round(b.multiply(r,MC))).subtract(payment));
            if(b.signum()<=0)return n;
        }
        return 600;
    }
    public Map<String,Object> plan(Scenario s){
        BigDecimal current=round(s.debts.stream().map(Planning::due).reduce(ZERO,BigDecimal::add));
        BigDecimal payment=emi(s.loan,s.rate,s.months);
        var series=new ArrayList<Map<String,Object>>();
        BigDecimal base=ZERO,changed=ZERO;
        for(int i=1;i<=120;i++){
            BigDecimal owed=ZERO;
            for(var d:s.debts)if(i<=d.months)owed=owed.add(due(d));
            base=base.add(s.income).subtract(s.expenses).subtract(owed);
            BigDecimal futureExpenses=s.expenses.multiply(ONE.add(s.growth.divide(HUNDRED,MC)),MC);
            changed=changed.add(s.income).subtract(i<=s.lossMonths?s.loss.min(s.income):ZERO).subtract(futureExpenses)
                .subtract(owed).subtract(i<=s.months?payment:ZERO);
            series.add(Map.of("month",i,"base",round(base),"changed",round(changed)));
        }
        var result=new HashMap<String,Object>();var schedule=schedule(s.loan,s.rate,s.months);
        result.put("series",series);result.put("current",current);result.put("emi",payment);result.put("schedule",schedule);
        result.put("totalInterest",schedule.stream().map(Line::interest).reduce(ZERO,BigDecimal::add));
        result.put("paymentWithExtra",round(current.add(s.extra)));result.put("debtToIncome",ratio(current.add(payment),s.income));
        result.put("avalanche",strategy(s.debts,current.add(s.extra),true));result.put("snowball",strategy(s.debts,current.add(s.extra),false));
                if(s.goals!=null){
            BigDecimal monthOne=(BigDecimal)series.getFirst().get("changed");
            result.put("goalShortfall",round(s.goals.stream().map(GoalInput::extra).reduce(ZERO,BigDecimal::add).subtract(monthOne).max(ZERO)));
            var projections=new ArrayList<Map<String,Object>>();
            for(GoalInput goal:s.goals){Map<String,Object> item=new LinkedHashMap<>();item.put("name",goal.name());item.put("baseMonths",eta(goal,series,"base"));item.put("changedMonths",eta(goal,series,"changed"));projections.add(item);}
            result.put("goalProjections",projections);
        }
        result.put("syntheticDemo",true);result.put("assumptions",List.of("All planning amounts in INR","Fixed rates and payments","No fees, taxes or lending decision","Risk model trained on fixed-seed synthetic cases once per process"));
        if(s.income.signum()>0)result.put("experiment",Models.experiment(ratio(current.add(payment),s.income).min(ONE).doubleValue(),ratio(s.expenses,s.income).min(ONE).doubleValue(),s.late.doubleValue()));
        return result;
    }
    private Integer eta(GoalInput g,List<Map<String,Object>> series,String key){
        BigDecimal remaining=g.remaining(),prev=ZERO;
        if(remaining.signum()==0)return 0;
        for(var p:series){BigDecimal current=(BigDecimal)p.get(key);remaining=remaining.subtract(g.extra().min(current.subtract(prev).max(ZERO)));prev=current;if(remaining.signum()<=0)return (Integer)p.get("month");}
        return null;
    }
}