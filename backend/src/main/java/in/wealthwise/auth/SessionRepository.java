package in.wealthwise.auth;
import java.util.*;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class SessionRepository {
    private final JdbcTemplate db;
    public SessionRepository(JdbcTemplate db){this.db=db;}
    public boolean lockPassword(UUID owner,String hash){return !db.queryForList("select id from accounts where id=? and password_hash=? for update",owner,hash).isEmpty();}
    public void create(UUID id,UUID owner,Timestamp expires){db.update("insert into auth_sessions(id,account,expires_at) values(?,?,?)",id,owner,expires);}
    public List<Map<String,Object>> lockByToken(String digest){return db.queryForList("""
        select id,account,expires_at from auth_sessions where id=(select family_id from refresh_tokens where token_hash=?)
        and revoked_at is null and expires_at>current_timestamp for update
        """,digest);}
    public Map<String,Object> token(String digest){return db.queryForMap("select id,revoked_at from refresh_tokens where token_hash=?",digest);}
    public Timestamp expires(UUID sid){return db.queryForObject("select expires_at from auth_sessions where id=?",Timestamp.class,sid);}
    public void refresh(UUID id,UUID owner,UUID sid,String hash,Timestamp expires,String ua){
        db.update("insert into refresh_tokens(id,account,family_id,token_hash,expires_at,user_agent) values(?,?,?,?,?,?)",id,owner,sid,hash,expires,ua);}
    public void replace(UUID old,UUID current){db.update("update refresh_tokens set revoked_at=current_timestamp,replaced_by=? where id=?",current,old);}
    public void revoke(UUID sid){db.update("update auth_sessions set revoked_at=current_timestamp where id=? and revoked_at is null",sid);db.update("update refresh_tokens set revoked_at=current_timestamp where family_id=? and revoked_at is null",sid);}
    public void endAll(UUID owner){db.update("update auth_sessions set revoked_at=current_timestamp where account=? and revoked_at is null",owner);db.update("update refresh_tokens set revoked_at=current_timestamp where account=? and revoked_at is null",owner);}
}

