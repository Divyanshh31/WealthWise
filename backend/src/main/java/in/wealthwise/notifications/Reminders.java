package in.wealthwise.notifications;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class Reminders {
    final ReminderRepository repo;
    final JavaMailSender sender;
    final String recipient=System.getenv("WW_TEST_INBOX");
    Reminders(ReminderRepository repo,ObjectProvider<JavaMailSender> sender){this.repo=repo;this.sender=sender.getIfAvailable();}
    boolean ready(){return sender!=null&&recipient!=null&&!recipient.isBlank();}
    Map<String,Object> status(UUID id){return Map.of("configured",ready(),"preference",repo.preference(id),"inbox",repo.inbox(id));}
    void enable(UUID id,boolean enabled){repo.enable(id,enabled);if(enabled&&!ready())deliver(id,LocalDate.now(ZoneId.of("Asia/Kolkata")));}
    @Scheduled(fixedDelay=3600000,initialDelay=60000)
    public void check(){LocalDate day=LocalDate.now(ZoneId.of("Asia/Kolkata"));for(var id:repo.enabled())deliver(id,day);}
    void deliver(UUID id,LocalDate day){
        if(!repo.lockSend(id,day))return;
        var msg=new SimpleMailMessage();msg.setSubject("WealthWise daily review");msg.setText("Review your budgets and upcoming payments in your private workspace.");
        if(!ready()){repo.deliver(id,day,msg.getSubject(),msg.getText());return;}
        msg.setTo(recipient);msg.setFrom(recipient);
        try{sender.send(msg);}catch(Exception e){repo.retry(id);}
    }
}

