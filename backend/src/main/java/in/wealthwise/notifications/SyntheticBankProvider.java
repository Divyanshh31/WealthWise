package in.wealthwise.notifications;
import java.time.*;
import java.util.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Component;
@Component
public class SyntheticBankProvider implements BankProvider {
 public List<Event> events(UUID account,Instant granted,Instant now){
   long elapsed=Math.max(0,Duration.between(granted,now).toSeconds());var out=new ArrayList<Event>();
   for(int i=0;i<3&&i*10<=elapsed;i++){
     UUID key=UUID.nameUUIDFromBytes((account.toString()+granted+i).getBytes(StandardCharsets.UTF_8));
     out.add(new Event("synthetic:"+key,key,List.of("TEST • Metro","TEST • Grocery","TEST • Phone").get(i),BigDecimal.valueOf(List.of(55,345,199).get(i)),LocalDate.ofInstant(granted.plusSeconds(i*10),ZoneId.of("Asia/Kolkata")),List.of("Transport","Food","Bills").get(i)));
   }return out;
 }
}

