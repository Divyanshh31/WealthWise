package in.wealthwise.notifications;
import java.util.*;
import java.time.*;
import java.sql.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class NotificationRepository {
 final JdbcTemplate db;public NotificationRepository(JdbcTemplate db){this.db=db;}
 public record Preferences(boolean due,boolean budget,boolean goal,LocalTime sendTime,String timezone){}
 public record Recipient(UUID id,String email,String language,Preferences preferences){}
 public record Outbox(UUID id,UUID account,String type,String recipient,String subject,String text,String html,int attempts){}
 private Recipient row(ResultSet r)throws SQLException{return new Recipient(r.getObject("id",UUID.class),r.getString("email"),r.getString("language"),new Preferences(r.getBoolean("due_enabled"),r.getBoolean("budget_enabled"),r.getBoolean("goal_enabled"),r.getObject("send_time",LocalTime.class),r.getString("timezone")));}
 private static final String R="select a.id,a.email,a.language,coalesce(p.due_enabled,false) as due_enabled,coalesce(p.budget_enabled,false) as budget_enabled,coalesce(p.goal_enabled,false) as goal_enabled,coalesce(p.send_time,cast('09:00:00' as time)) as send_time,coalesce(p.timezone,'Asia/Kolkata') as timezone from accounts a left join notification_preferences p on a.id=p.account where a.verified_at is not null";
 public List<Recipient> recipients(){return db.query(R+" and (p.due_enabled or p.budget_enabled or p.goal_enabled)",(r,i)->row(r));}
 public Optional<Recipient> recipient(UUID id){return db.query(R+" and a.id=?",(r,i)->row(r),id).stream().findFirst();}
 public Preferences preferences(UUID id){return db.query("select due_enabled,budget_enabled,goal_enabled,send_time,timezone from notification_preferences where account=?",(r,i)->new Preferences(r.getBoolean(1),r.getBoolean(2),r.getBoolean(3),r.getObject(4,LocalTime.class),r.getString(5)),id).stream().findFirst().orElse(new Preferences(false,false,false,LocalTime.of(9,0),"Asia/Kolkata"));}
 public void lockOwner(UUID id){db.queryForObject("select id from accounts where id=? for update",UUID.class,id);}
 public void preferences(UUID id,Preferences p){lockOwner(id);if(db.update("update notification_preferences set due_enabled=?,budget_enabled=?,goal_enabled=?,send_time=?,timezone=? where account=?",p.due,p.budget,p.goal,p.sendTime,p.timezone,id)==0)db.update("insert into notification_preferences(account,due_enabled,budget_enabled,goal_enabled,send_time,timezone) values(?,?,?,?,?,?)",id,p.due,p.budget,p.goal,p.sendTime,p.timezone);}
 public void legacy(UUID owner,boolean enabled){if(db.update("update reminders set enabled=? where account=?",enabled,owner)==0)db.update("insert into reminders(account,enabled) values(?,?)",owner,enabled);}
 public List<Map<String,Object>> legacyPrefs(UUID owner){return db.queryForList("select enabled,last_sent from reminders where account=?",owner);}
 public List<Map<String,Object>> legacyInbox(UUID owner){return db.queryForList("select sent_on,subject,body from (select sent_on,subject,body from outbox where account=? union all select event_date as sent_on,subject,body_text as body from notification_outbox where account=? and type='REVIEW' and status='SENT') old_and_new order by sent_on desc limit 7",owner,owner);}
 public boolean exists(UUID account,String type,LocalDate day){return db.queryForObject("select count(*) from notification_outbox where account=? and type=? and event_date=?",Integer.class,account,type,day)>0;}
 public void token(UUID account,String type,String hash){db.update("insert into notification_unsubscribe(id,account,type,token_hash) values(?,?,?,?)",UUID.randomUUID(),account,type,hash);}
 public Optional<Map<String,Object>> consume(String hash){var found=db.queryForList("select id,account,type from notification_unsubscribe where token_hash=? and used_at is null for update",hash);if(found.isEmpty())return Optional.empty();db.update("update notification_unsubscribe set used_at=current_timestamp where id=?",found.getFirst().get("id"));return Optional.of(found.getFirst());}
 public void enqueue(UUID id,UUID owner,String type,LocalDate day,String email,String subject,String text,String html){db.update("insert into notification_outbox(id,account,type,event_date,recipient,subject,body_text,body_html,status) values(?,?,?,?,?,?,?,?,'PENDING')",id,owner,type,day,email,subject,text,html);db.update("insert into notifications(id,account,outbox_id,type,subject,body) values(?,?,?,?,?,?)",UUID.randomUUID(),owner,id,type,subject,text);}
 public List<Outbox> pending(UUID owner){String where=owner==null?"":" and account=?";return db.query("select id,account,type,recipient,subject,body_text,body_html,attempts from notification_outbox where status='PENDING' and next_attempt<=current_timestamp"+where+" order by created_at limit 100 for update",(r,i)->new Outbox(r.getObject("id",UUID.class),r.getObject("account",UUID.class),r.getString("type"),r.getString("recipient"),r.getString("subject"),r.getString("body_text"),r.getString("body_html"),r.getInt("attempts")),owner==null?new Object[0]:new Object[]{owner});}
 public void sent(Outbox o){db.update("update notification_outbox set status='SENT',attempts=attempts+1,sent_at=current_timestamp where id=? and account=? and status='PENDING'",o.id,o.account);if(o.type.equals("REVIEW"))db.update("update reminders set last_sent=current_date where account=?",o.account);}
 public void failed(Outbox o){int a=o.attempts+1;long delay=Math.min(3600,60L*(1L<<Math.min(a-1,6)));db.update("update notification_outbox set status=?,attempts=?,next_attempt=? where id=? and account=?",a>=6?"FAILED":"PENDING",a,Timestamp.from(Instant.now().plusSeconds(delay)),o.id,o.account);}
 public void cancel(Outbox o){db.update("update notification_outbox set status='CANCELLED' where id=? and account=?",o.id,o.account);}
 public List<Map<String,Object>> inbox(UUID id){return db.queryForList("select id,type,subject,body,created_at,read_at from notifications where account=? order by created_at desc limit 100",id);}
 public boolean markRead(UUID owner,UUID id){return db.update("update notifications set read_at=coalesce(read_at,current_timestamp) where account=? and id=?",owner,id)==1;}
}
