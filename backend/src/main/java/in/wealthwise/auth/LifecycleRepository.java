package in.wealthwise.auth;
import java.util.*;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LifecycleRepository {
    private final JdbcTemplate db;
    public LifecycleRepository(JdbcTemplate db){this.db=db;}
    public void register(UUID id,String email,String hash,boolean demo){db.update("insert into accounts(id,email,password_hash,is_demo) values(?,?,?,?)",id,email,hash,demo);}
    public List<String> unverified(UUID id){return db.queryForList("select email from accounts where id=? and verified_at is null for update",String.class,id);}
    public List<UUID> resettable(String email){return db.queryForList("select id from accounts where email=? and is_demo=false for update",UUID.class,email);}
    public void expireTokens(UUID id,String purpose){db.update("update account_tokens set used_at=current_timestamp where account=? and purpose=? and used_at is null",id,purpose);}
    public void token(UUID message,UUID id,String purpose,String hash,Timestamp deadline){db.update("insert into account_tokens(id,account,purpose,token_hash,expires_at) values(?,?,?,?,?)",message,id,purpose,hash,deadline);}
    public List<UUID> lockTokenOwner(String hash,String purpose){return db.queryForList("""
        select id from accounts where id=(select account from account_tokens where token_hash=? and purpose=?) for update
        """,UUID.class,hash,purpose);}
    public boolean consume(UUID account,String hash,String purpose){return db.update("""
        update account_tokens set used_at=current_timestamp where account=? and token_hash=? and purpose=?
        and used_at is null and expires_at>current_timestamp
        """,account,hash,purpose)==1;}
    public void verify(UUID id){db.update("update accounts set verified_at=current_timestamp where id=?",id);}
    public List<String> password(UUID id){return db.queryForList("select password_hash from accounts where id=? for update",String.class,id);}
    public void password(UUID id,String hash){db.update("update accounts set password_hash=? where id=?",hash,id);db.update("update account_tokens set used_at=current_timestamp where account=? and used_at is null",id);}
    public List<UUID> families(UUID id){return db.queryForList("select id from families where creator=? for update",UUID.class,id);}
    public void removeMembership(UUID id){db.update("delete from members where account=?",id);}
    public List<UUID> successors(UUID family){return db.queryForList("""
        select account from members join accounts on accounts.id=members.account
        where family=? and accepted=true order by is_demo,accounts.created_at,account for update
        """,UUID.class,family);}
    public void transfer(UUID family,UUID owner){db.update("update families set creator=? where id=?",owner,family);db.update("update members set role='OWNER' where family=? and account=?",family,owner);}
    public void dissolve(UUID family){
        db.update("update items set family=null where family=?",family);
        for(String table:List.of("ledger","goals","goal_contributions","budgets","loans","credit_cards","trades","price_quotes","exchange_rates","documents","document_chunks","transaction_labels","saved_scenarios"))
            db.update("update "+table+" set family=null,version=version+1,updated_at=current_timestamp where family=?",family);
        db.update("delete from families where id=?",family);
    }
    public List<UUID> eraseRecords(UUID me){
        db.update("delete from family_invites where email=(select email from accounts where id=?)",me);
        for(String table:List.of("items","ledger","goals","goal_contributions","budgets","loans","credit_cards","trades","price_quotes","exchange_rates","documents","document_chunks","transaction_labels","saved_scenarios"))
            db.update("delete from "+table+" where owner_id=?",me);
        for(String table:List.of("test_feeds","outbox","reminders"))db.update("delete from "+table+" where account=?",me);
        return db.queryForList("select id from account_tokens where account=?",UUID.class,me);
    }
    public void deleteAccount(UUID id){db.update("delete from accounts where id=?",id);}
    public List<UUID> expiredDemos(Timestamp cutoff){return db.queryForList("select id from accounts where is_demo=true and created_at<=? for update",UUID.class,cutoff);}
    public void expiredSessions(){db.update("delete from auth_sessions where expires_at<=current_timestamp");}
    public List<UUID> expiredTokens(){return db.queryForList("select id from account_tokens where used_at is not null or expires_at<=current_timestamp for update",UUID.class);}
    public void deleteToken(UUID id){db.update("delete from account_tokens where id=?",id);}
    public List<UUID> notificationIds(UUID account){return db.queryForList("select id from notification_outbox where account=?",UUID.class,account);}
}