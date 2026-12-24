package in.wealthwise.notifications;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class FeedRepository {
    final JdbcTemplate db;public FeedRepository(JdbcTemplate db){this.db=db;}
    public void consent(UUID id,boolean enabled){
        if(!enabled){db.update("update test_feeds set enabled=false where account=?",id);return;}
        if(db.update("update test_feeds set enabled=true,connected_at=current_timestamp,last_event=null where account=? and enabled=false",id)==0
            &&db.queryForObject("select count(*) from test_feeds where account=?",Integer.class,id)==0)
            db.update("insert into test_feeds(account,enabled,connected_at) values(?,true,current_timestamp)",id);
    }
    public List<Map<String,Object>> status(UUID id){return db.queryForList("select enabled,connected_at,last_event from test_feeds where account=?",id);}
    public List<Instant> started(UUID id){return db.query("select connected_at from test_feeds where account=? and enabled=true for update",(rs,i)->rs.getTimestamp(1).toInstant(),id);}
    public boolean exists(UUID owner,UUID key){return db.queryForObject("select count(*) from ledger where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true))",Integer.class,owner,key,owner)>0;}
    public void insert(UUID key,UUID id,String description,BigDecimal amount,LocalDate date,String category){
        db.update("insert into ledger(id,owner_id,description,amount,currency,kind,booked_on,category) values(?,?,?,?,'INR','EXPENSE',?,?)",key,id,description,amount,date,category);
    }
    public void synced(UUID id){db.update("update test_feeds set last_event=current_timestamp where account=?",id);}
}

