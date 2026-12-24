package in.wealthwise;
import in.wealthwise.planning.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import java.math.*;
import static org.junit.jupiter.api.Assertions.*;

class FinanceTest {
    static BigDecimal bd(String value){return new BigDecimal(value);}
    @Test void installments(){
        assertEquals(bd("16606.68"),Planning.emi(bd("800000"),bd("9"),60));
        assertEquals(0,Planning.schedule(bd("100"),BigDecimal.ZERO,3).getLast().outstanding().signum());
        var rows=Planning.schedule(bd("800000"),bd("9"),60);assertEquals(60,rows.size());
        assertEquals(0,bd("800000").compareTo(rows.stream().map(Planning.Line::principal).reduce(BigDecimal.ZERO,BigDecimal::add)));
        assertEquals(bd("18199.14"),Planning.emi(bd("1500000"),bd("8"),120));
        assertEquals(0,Planning.schedule(bd("1500000"),bd("8"),120).getLast().outstanding().signum());
    }
    @Test void repayment(){
        var loans=List.of(new Planning.Debt(bd("10000"),bd("10"),12,bd("1000")),new Planning.Debt(bd("30000"),bd("35"),36,bd("1500")));
        var a=Planning.strategy(loans,bd("3000"),true);var s=Planning.strategy(loans,bd("3000"),false);
        assertTrue(a.cleared()&&s.cleared());assertTrue(a.interest().compareTo(s.interest())<0);
        assertFalse(Planning.strategy(List.of(new Planning.Debt(bd("100000"),bd("30"),600,bd("20"))),bd("20"),true).cleared());
    }
    @Test void classificationEvaluation(){
        String[][] fixtures={{"metro recharge ticket","Transport"},{"cab ride","Transport"},{"coffee counter","Food"},{"swiggy order","Food"},{"city rent","Housing"},{"monthly apartment","Housing"},{"purchase shoes","Shopping"},{"amazon order","Shopping"},{"gas supply","Bills"},{"phone recharge","Bills"},{"unknown merchant","Other"},{"local bakery","Food"}};
        Map<String,Integer> counts=new HashMap<>();for(var record:fixtures)counts.merge(record[1],1,Integer::sum);
        double score=0,baseline=0;
        for(var name:counts.keySet()){
            int hits=0,predictions=0;for(var record:fixtures){String predicted=Models.classify(record[0],List.of());if(predicted.equals(name)){predictions++;if(name.equals(record[1]))hits++;}}
            score+=2.0*hits/(predictions+counts.get(name));if(name.equals("Food"))baseline=2.0*counts.get(name)/(fixtures.length+counts.get(name));
        }
        System.out.printf("Fixture macro F1 %.3f, most frequent baseline %.3f%n",score/counts.size(),baseline/counts.size());assertTrue(score>baseline);
    }
    @Test void timeSeriesEvaluation(){
        List<BigDecimal> series=List.of("10200","11300","12100","12950","14100","15500","16100","17000","18050").stream().map(FinanceTest::bd).toList();
        BigDecimal error=BigDecimal.ZERO,naive=BigDecimal.ZERO,meanBaseline=BigDecimal.ZERO;
        for(int i=5;i<series.size();i++){var history=series.subList(0,i);error=error.add(series.get(i).subtract(Models.forecast(history)).abs());naive=naive.add(series.get(i).subtract(history.getLast()).abs());meanBaseline=meanBaseline.add(series.get(i).subtract(history.stream().reduce(BigDecimal.ZERO,BigDecimal::add).divide(BigDecimal.valueOf(i),MathContext.DECIMAL128)).abs());}
        System.out.printf("Fixture MAE %s, last-month MAE %s, historical mean MAE %s%n",Planning.round(error.divide(bd("4"))),Planning.round(naive.divide(bd("4"))),Planning.round(meanBaseline.divide(bd("4"))));assertTrue(error.compareTo(naive)<0);assertTrue(error.compareTo(meanBaseline)<0);
    }
    @Test void anomalies(){
        var sample=new ArrayList<Map<String,Object>>();for(int i=0;i<7;i++)sample.add(Map.of("currency","INR","kind","EXPENSE","amount",BigDecimal.valueOf(i==6?7000:300+i),"booked_on","2026-12-12","id",i));
        assertEquals(List.of(6),Models.analyze(sample).getFirst().get("flags"));
    }
    @Test void experimentalRiskOrdering(){assertTrue(Models.experiment(.9,.95,.9).estimate()>Models.experiment(.1,.4,0).estimate());}
}

