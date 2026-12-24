package in.wealthwise.planning;

import java.util.*;
import java.time.YearMonth;
import java.util.stream.*;
import java.math.*;

public final class Models {
    private static final MathContext MC=MathContext.DECIMAL128;
    private static final BigDecimal ZERO=BigDecimal.ZERO;
    static final Map<String,String> seeds=Map.of(
        "Food","swiggy zomato bigbasket groceries food restaurant coffee milk cafe grocery lunch dinner market",
        "Shopping","amazon flipkart shoes clothes mall shopping myntra fashion store",
        "Bills","electricity gas water recharge airtel internet phone netflix jio broadband bill",
        "Housing","rent housing maintenance repairs landlord apartment",
        "Transport","uber ola metro petrol fuel bus taxi train rail ticket cab flight");
    public static List<String> words(String s){return Arrays.stream(s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{M}0-9]+")).filter(x->!x.isBlank()).toList();}
    public static String classify(String text,List<Map<String,Object>> samples){
        Map<String,List<String>> corpus=new TreeMap<>();seeds.forEach((k,v)->corpus.put(k,new ArrayList<>(words(v))));
        for(var s:samples){var bag=corpus.get(s.get("category"));if(bag==null&&"Other".equals(s.get("category")))bag=corpus.computeIfAbsent("Other",k->new ArrayList<>());if(bag!=null)bag.addAll(words(s.get("description").toString()));}
        var vocab=corpus.values().stream().flatMap(List::stream).collect(Collectors.toSet());
        var features=words(text).stream().filter(vocab::contains).toList();if(features.isEmpty())return "Other";
        return corpus.entrySet().stream().max(Comparator.comparingDouble(e->features.stream().mapToDouble(w->Math.log((Collections.frequency(e.getValue(),w)+1.0)/(e.getValue().size()+vocab.size()))).sum())).orElseThrow().getKey();
    }
    public static BigDecimal forecast(List<BigDecimal> values){
        int n=values.size();if(n<2)return n==1?values.getFirst():ZERO;
        BigDecimal mean=values.stream().reduce(ZERO,BigDecimal::add).divide(BigDecimal.valueOf(n),MC),num=ZERO,den=ZERO;
        BigDecimal center=BigDecimal.valueOf(n-1).divide(BigDecimal.TWO,MC);
        for(int i=0;i<n;i++){BigDecimal x=BigDecimal.valueOf(i).subtract(center);num=num.add(x.multiply(values.get(i).subtract(mean),MC));den=den.add(x.multiply(x,MC));}
        return Planning.round(mean.add(BigDecimal.valueOf(n+1).divide(BigDecimal.TWO,MC).multiply(num.divide(den,MC),MC)).max(ZERO));
    }
    static BigDecimal median(List<BigDecimal> source){var v=new ArrayList<>(source);v.sort(Comparator.naturalOrder());return v.get(v.size()/2).add(v.get((v.size()-1)/2)).divide(BigDecimal.TWO,MC);}
    public static List<Map<String,Object>> analyze(List<Map<String,Object>> rows){
        var groups=rows.stream().filter(x->"EXPENSE".equals(x.get("kind"))).collect(Collectors.groupingBy(r->r.get("currency")));
        List<Map<String,Object>> out=new ArrayList<>();
        groups.forEach((unit,group)->{
            var months=new TreeMap<YearMonth,BigDecimal>();for(var x:group)months.merge(YearMonth.parse(x.get("booked_on").toString().substring(0,7)),value(x),BigDecimal::add);
            var last=months.lastKey();int n=(int)Math.min(12,java.time.temporal.ChronoUnit.MONTHS.between(months.firstKey(),last)+1);
            var v=IntStream.range(0,n).mapToObj(i->months.getOrDefault(last.minusMonths(n-1-i),ZERO)).toList();
            var amounts=group.stream().map(Models::value).toList();BigDecimal m=median(amounts),mad=median(amounts.stream().map(a->a.subtract(m).abs()).toList());
            BigDecimal cutoff=m.add(mad.multiply(new BigDecimal("5.1891")).max(m));
            var unusual=group.stream().filter(x->group.size()>=5&&value(x).compareTo(cutoff)>0).map(x->x.get("id")).toList();
            out.add(Map.of("currency",unit,"month",last.plusMonths(1).toString(),"months",n,"forecast",forecast(v),"flags",unusual,"observed",months.size()));
        });return out;
    }
    static BigDecimal value(Map<String,Object> r){return new BigDecimal(r.get("amount").toString());}
    public record Risk(double estimate,double brier,double precision,double recall){}
    private record Fit(double[] weights,double brier,double precision,double recall){}
    private static final Fit FIT=train();
    private static Fit train(){
        Random random=new Random(73);double[] w=new double[4];int tp=0,fp=0,fn=0;double error=0;
        for(int i=0;i<6000;i++){
            double[] x={1,random.nextDouble(),random.nextDouble(),random.nextDouble()};
            int y=random.nextDouble()<sigmoid(-5+4*x[1]+2*x[2]+3*x[3])?1:0;
            double p=sigmoid(IntStream.range(0,4).mapToDouble(k->x[k]*w[k]).sum());
            if(i<5000)for(int k=0;k<4;k++)w[k]+=.055*(y-p)*x[k];
            else{error+=(y-p)*(y-p);if(p>=.5&&y==1)tp++;if(p>=.5&&y==0)fp++;if(p<.5&&y==1)fn++;}
        }
        return new Fit(w,error/1000,(double)tp/Math.max(1,tp+fp),(double)tp/Math.max(1,tp+fn));
    }
    public static Risk experiment(double debt,double spending,double late){double[] w=FIT.weights;return new Risk(sigmoid(w[0]+w[1]*debt+w[2]*spending+w[3]*late),FIT.brier,FIT.precision,FIT.recall);}
    static double sigmoid(double n){return 1/(1+Math.exp(-n));}
}

