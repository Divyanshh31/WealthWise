package in.wealthwise.family;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FamilyRepository {
    private final JdbcTemplate db;
    public FamilyRepository(JdbcTemplate db){this.db=db;}
    public record Membership(UUID family,String role){}
    public Optional<Membership> acceptedMembership(UUID me,boolean lock){return db.query("select family,role from members where account=? and accepted=true"+(lock?" for update":""),(r,i)->new Membership(r.getObject("family",UUID.class),r.getString("role")),me).stream().findFirst();}
    public Optional<String> role(UUID family,UUID account){return db.queryForList("select role from members where family=? and account=? and accepted=true",String.class,family,account).stream().findFirst();}
    public boolean setRole(UUID family,UUID account,String role){return db.update("update members set role=? where family=? and account=? and accepted=true",role,family,account)==1;}
    public void transfer(UUID family,UUID from,UUID to){db.update("update families set creator=? where id=? and creator=?",to,family,from);setRole(family,from,"MEMBER");setRole(family,to,"OWNER");}
    public void close(UUID family){
        db.update("update items set family=null where family=?",family);
        for(String t:List.of("ledger","goals","goal_contributions","budgets","loans","credit_cards","trades","price_quotes","exchange_rates","documents","document_chunks","transaction_labels","saved_scenarios"))
            db.update("update "+t+" set family=null,version=version+1,updated_at=current_timestamp where family=?",family);
        db.update("delete from members where family=?",family);db.update("delete from families where id=?",family);
    }
    public List<Map<String,Object>> membership(UUID me){return db.queryForList("select label,creator,accepted,family,role from families join members on families.id=family where account=?",me);}
    public List<Map<String,Object>> members(UUID family){return db.queryForList("select account,email,accepted,role from members join accounts on account=id where family=? order by email",family);}
    public List<Map<String,Object>> invitations(UUID family){return db.queryForList("select id,email from family_invites where family=? order by invited_at",family);}
    public List<Map<String,Object>> invitationsFor(UUID me){return db.queryForList("""
        select f.id as family,f.label from family_invites i join families f on f.id=i.family
        join accounts a on a.email=i.email where a.id=? and a.verified_at is not null order by i.invited_at,i.id
        """,me);}
    public UUID creator(UUID family){return db.queryForObject("select creator from families where id=?",UUID.class,family);}
    public void create(UUID family,String label,UUID owner){db.update("insert into families values(?,?,?)",family,label,owner);}
    public void enroll(UUID account,UUID family,String role){db.update("insert into members(account,family,accepted,role) values(?,?,true,?)",account,family,role);}
    public void lock(UUID family){db.queryForObject("select id from families where id=? for update",UUID.class,family);}
    public void invite(UUID family,String email){
        if(db.queryForObject("select count(*) from family_invites where family=? and email=?",Integer.class,family,email)==0)
            db.update("insert into family_invites(id,family,email) values(?,?,?)",UUID.randomUUID(),family,email);
    }
    public boolean accept(UUID family,UUID account){return db.update("delete from family_invites where family=? and email=(select email from accounts where id=? and verified_at is not null)",family,account)==1;}
    public boolean cancel(UUID family,UUID id){return db.update("delete from family_invites where id=? and family=?",id,family)>0;}
    public void decline(UUID family,UUID account){db.update("delete from family_invites where family=? and email=(select email from accounts where id=?)",family,account);}
    public Optional<UUID> memberFamily(UUID account){return db.queryForList("select family from members where account=? for update",UUID.class,account).stream().findFirst();}
    public void leave(UUID owner,UUID family){
        db.update("update items set family=null where owner_id=? and family=?",owner,family);
        for(String t:List.of("ledger","goals","goal_contributions","budgets","loans","credit_cards","trades","price_quotes","exchange_rates","documents","document_chunks","transaction_labels","saved_scenarios"))
            db.update("update "+t+" set family=null,version=version+1,updated_at=current_timestamp where owner_id=? and family=?",owner,family);
        db.update("delete from members where account=? and family=?",owner,family);
    }
}

