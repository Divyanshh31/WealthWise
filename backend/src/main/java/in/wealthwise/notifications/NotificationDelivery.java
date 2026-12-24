package in.wealthwise.notifications;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import java.nio.file.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
@Component
public class NotificationDelivery {
 final Path mailbox;final String mode;final int port;
 public NotificationDelivery(@Value("${ww.mail-dir:synthetic-mail}") String mailbox,@Value("${ww.notifications.delivery:mailbox}") String mode,@Value("${ww.mailpit.port:1025}") int port){this.mailbox=Path.of(mailbox).toAbsolutePath();this.mode=mode;this.port=port;}
 public boolean mailpit(){return "mailpit".equals(mode);}
 public void send(NotificationRepository.Outbox out)throws Exception{
  if(mailpit()){var sender=new JavaMailSenderImpl();sender.setHost("127.0.0.1");sender.setPort(port);sender.getJavaMailProperties().put("mail.smtp.connectiontimeout","3000");sender.getJavaMailProperties().put("mail.smtp.timeout","3000");var mime=sender.createMimeMessage();var h=new MimeMessageHelper(mime,true,"UTF-8");h.setTo(out.recipient());h.setFrom("wealthwise@example.test");h.setSubject(out.subject());h.setText(out.text(),out.html());sender.send(mime);}
  else{if(!"mailbox".equals(mode))throw new IOException("Unsupported delivery");Files.createDirectories(mailbox);Path p=mailbox.resolve(out.id()+".notice.txt");String body="To: "+out.recipient()+"\nPurpose: NOTIFICATION\nSubject: "+out.subject()+"\n\n"+out.text()+"\n\n--- HTML ---\n"+out.html();try{Files.writeString(p,body,StandardCharsets.UTF_8,StandardOpenOption.CREATE_NEW);}catch(FileAlreadyExistsException already){}}
 }
}
