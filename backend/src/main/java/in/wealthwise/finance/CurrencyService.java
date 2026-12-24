package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.finance.FinanceTypes.Currency;
import java.util.*;
import java.time.*;
import java.math.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CurrencyService {
    public static final MathContext MC=MathContext.DECIMAL128;
    public record Evidence(Currency currency,BigDecimal rate,String rateSource,LocalDate rateDate){}
    public record Money(BigDecimal amount,Currency displayCurrency,String rateSource,LocalDate rateDate,
                        boolean combinedAvailable,Map<Currency,BigDecimal> subtotals,List<Evidence> rates){}
    public interface RateProvider { Optional<Evidence> rate(Currency currency,LocalDate date); }
    public static final class ManualRateProvider implements RateProvider {
        final List<Row> rates;
        public ManualRateProvider(List<Row> rates){this.rates=List.copyOf(rates);}
        public Optional<Evidence> rate(Currency currency,LocalDate date){
            if(currency==Currency.INR)return Optional.of(new Evidence(currency,BigDecimal.ONE,"INR base",date));
            return rates.stream().filter(r->r.data() instanceof Rate rate&&rate.currency()==currency&&!rate.asOf().isAfter(date))
                .max(Comparator.comparing((Row r)->((Rate)r.data()).asOf()).thenComparing(Row::createdAt).thenComparing(Row::id))
                .map(r->{var v=(Rate)r.data();return new Evidence(currency,v.rate(),v.source(),v.asOf());});
        }
    }
    public record Value(BigDecimal amount,Currency currency,LocalDate date){}
    private final FinanceService finance;
    public CurrencyService(FinanceService finance){this.finance=finance;}
    @Transactional(readOnly=true) public RateProvider provider(UUID user,boolean shared){return new ManualRateProvider(finance.list(Entity.RATES,user,shared));}
    public static BigDecimal display(BigDecimal value,Currency currency){return value.setScale(currency==Currency.JPY?0:2,RoundingMode.HALF_EVEN);}
    public Money convert(Value v,Currency target,RateProvider provider){return total(List.of(v),target,provider);}
    public Money total(Collection<Value> values,Currency target,RateProvider provider){
        var currencies=new EnumMap<Currency,BigDecimal>(Currency.class);Set<Evidence> evidence=new LinkedHashSet<>();BigDecimal sum=BigDecimal.ZERO;boolean complete=true;
        for(Value v:values){
            currencies.merge(v.currency,v.amount,BigDecimal::add);
            if(v.amount.signum()==0)continue;
            if(v.currency==target){sum=sum.add(v.amount);evidence.add(new Evidence(target,BigDecimal.ONE,"Same currency",v.date));continue;}
            var from=provider.rate(v.currency,v.date);var to=provider.rate(target,v.date);
            from.ifPresent(evidence::add);to.ifPresent(evidence::add);
            if(from.isEmpty()||to.isEmpty()){complete=false;continue;}
            sum=sum.add(v.amount.multiply(from.get().rate,MC).divide(to.get().rate,MC));
        }
        List<Evidence> provenance=List.copyOf(evidence);
        String source=!complete?"Missing rate":provenance.isEmpty()?"No conversion needed":String.join("; ",provenance.stream().map(Evidence::rateSource).distinct().toList());
        LocalDate date=provenance.stream().map(Evidence::rateDate).max(Comparator.naturalOrder()).orElse(null);
        return new Money(complete?display(sum,target):null,target,source,date,complete,Map.copyOf(currencies),provenance);
    }
}

