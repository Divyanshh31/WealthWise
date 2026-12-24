package in.wealthwise.auth;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class AccountRepository {
    private final JdbcTemplate db;
    public AccountRepository(JdbcTemplate db){this.db=db;}
    public record Identity(UUID id,String hash){}
    public void health(){db.queryForObject("select 1",Integer.class);}
    public Optional<Identity> identity(String email){return db.query("select id,password_hash from accounts where email=?",(r,i)->new Identity(r.getObject(1,UUID.class),r.getString(2)),email).stream().findFirst();}
    public Map<String,Object> me(UUID id){return db.queryForMap("select email,language,display_currency as currency,verified_at is not null as verified,is_demo from accounts where id=?",id);}
    public void preferences(UUID id,String language,String currency){db.update("update accounts set language=?,display_currency=? where id=?",language,currency,id);}
}

