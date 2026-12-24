package in.wealthwise.common;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class Audit {
    private final JdbcTemplate db;
    Audit(JdbcTemplate db){this.db=db;}
    public void log(UUID actor,String event,UUID related){
        db.update("insert into audit_events(id,actor,event_type,related_id) values(?,?,?,?)",
            UUID.randomUUID(),actor,event,related);
    }
}
