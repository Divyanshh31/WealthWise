package in.wealthwise.notifications;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class ReminderRepository {
    final JdbcTemplate db;
    public ReminderRepository(JdbcTemplate db){this.db=db;}
    public List<Map<String,Object>> preference(UUID id){return db.queryForList("select enabled,last_sent from reminders where account=?",id);}
    public List<Map<String,Object>> inbox(UUID id){return db.queryForList("select sent_on,subject,body from outbox where account=? order by sent_on desc limit 7",id);}
    public void enable(UUID id,boolean enabled){if(db.update("update reminders set enabled=? where account=?",enabled,id)==0)db.update("insert into reminders(account,enabled) values(?,?)",id,enabled);}
    public List<UUID> enabled(){return db.queryForList("select account from reminders where enabled=true",UUID.class);}
    public boolean lockSend(UUID id,LocalDate day){return db.update("update reminders set last_sent=? where account=? and enabled=true and (last_sent is null or last_sent<?)",day,id,day)==1;}
    public void deliver(UUID id,LocalDate day,String subject,String body){db.update("insert into outbox values(?,?,?,?)",id,day,subject,body);}
    public void retry(UUID id){db.update("update reminders set last_sent=null where account=?",id);}
}

