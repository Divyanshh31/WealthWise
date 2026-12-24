package in.wealthwise.notifications;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class FeedRepository {
 final JdbcTemplate db;public FeedRepository(JdbcTemplate db){this.db=db;}
 public void lockOwner(UUID owner){db.queryForObject("select id from accounts where id=? for update",UUID.class,owner);}
 public void consent(UUID owner,boolean enabled){
    lockOwner(owner);
    var rows=db.queryForList("select enabled,consent_id from test_feeds where account=? for update",owner);
    if(!enabled){if(!rows.isEmpty()){db.update("update bank_consents set revoked_at=coalesce(revoked_at,current_timestamp) where account=? and id=?",owner,rows.getFirst().get("consent_id"));db.update("update test_feeds set enabled=false,revoked_at=coalesce(revoked_at,current_timestamp) where account=?",owner);}return;}
    if(!rows.isEmpty()&&Boolean.TRUE.equals(rows.getFirst().get("enabled")))return;
    UUID consent=UUID.randomUUID();db.update("insert into bank_consents(id,account,scope,provider,granted_at) values(?,?,'personal','synthetic',current_timestamp)",consent,owner);
    if(rows.isEmpty())db.update("insert into test_feeds(account,enabled,connected_at,consent_id) values(?,true,current_timestamp,?)",owner,consent);
    else db.update("update test_feeds set enabled=true,connected_at=current_timestamp,last_event=null,last_sync=null,revoked_at=null,consent_id=? where account=?",consent,owner);
 }
 public List<Map<String,Object>> status(UUID owner){return db.queryForList("select t.enabled,t.connected_at,t.last_event,t.last_sync,t.revoked_at,t.consent_scope as scope,c.provider,c.granted_at from test_feeds t left join bank_consents c on c.id=t.consent_id and c.account=t.account where t.account=?",owner);}
 public List<Instant> started(UUID owner){return db.query("select connected_at from test_feeds where account=? and enabled=true and revoked_at is null for update",(r,i)->r.getTimestamp(1).toInstant(),owner);}
 public List<UUID> activeOwners(){return db.queryForList("select account from test_feeds where enabled=true and revoked_at is null",UUID.class);}
 public boolean exists(UUID owner,BankProvider.Event event){return db.queryForObject("select count(*) from ledger where owner_id=? and (id=? or bank_external_id=?)",Integer.class,owner,event.ledgerId(),event.externalId())>0;}
 public void insert(UUID owner,BankProvider.Event e){db.update("insert into ledger(id,owner_id,description,amount,currency,kind,booked_on,category,bank_external_id) values(?,?,?,?,'INR','EXPENSE',?,?,?)",e.ledgerId(),owner,e.description(),e.amount(),e.date(),e.category(),e.externalId());}
 public void synced(UUID owner,boolean inserted){db.update("update test_feeds set last_sync=current_timestamp"+(inserted?",last_event=current_timestamp":"")+" where account=? and enabled=true",owner);}
}

