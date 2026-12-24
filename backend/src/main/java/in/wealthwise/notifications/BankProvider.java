package in.wealthwise.notifications;
import java.util.*;
import java.time.*;
import java.math.BigDecimal;
public interface BankProvider {
 record Event(String externalId,UUID ledgerId,String description,BigDecimal amount,LocalDate date,String category){}
 List<Event> events(UUID account,Instant granted,Instant now);
}

