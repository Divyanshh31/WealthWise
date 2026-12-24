package in.wealthwise.auth;
import in.wealthwise.common.*;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AccountService {
    final AccountRepository repo;final BCryptPasswordEncoder passwords;final String dummyHash;
    final Sessions sessions;final Lifecycle lifecycle;final AuthLimits limits;final Audit audit;
    public AccountService(AccountRepository repo,BCryptPasswordEncoder passwords,Sessions sessions,Lifecycle lifecycle,AuthLimits limits,Audit audit){
        this.repo=repo;this.passwords=passwords;this.sessions=sessions;this.lifecycle=lifecycle;this.limits=limits;this.audit=audit;dummyHash=passwords.encode(UUID.randomUUID().toString());
    }
    public Map<String,String> health(){repo.health();return Map.of("status","UP");}
    public void register(Accounts.Credentials body,String ip){
        limits.check("register",ip,body.normalized());
        if(body.demo()&&!body.normalized().matches("sample-[a-f0-9]{8}-[a-f0-9]{3}@example[.]test"))throw new Problems.Failure(400,"INVALID_DEMO");
        try{lifecycle.register(body.normalized(),body.password(),body.demo());}
        catch(DuplicateKeyException e){throw new Problems.Failure(409,"DUPLICATE_EMAIL");}
    }
    public Sessions.Result login(Accounts.Credentials body,String ip,String ua){
        limits.check("login",ip,body.normalized());
        var found=repo.identity(body.normalized());
        if(!passwords.matches(body.password(),found.map(AccountRepository.Identity::hash).orElse(dummyHash))||found.isEmpty()){
            audit.log(found.map(AccountRepository.Identity::id).orElse(null),"LOGIN_FAILED",null);throw new Problems.Failure(401,"INVALID_CREDENTIALS");
        }
        var identity=found.get();return sessions.start(identity.id(),identity.hash(),ua);
    }
    public Sessions.Result refresh(String token,String agent,UUID expected){return sessions.rotate(token,agent,expected);}
    public void revoke(UUID id){sessions.revoke(id);}
    public Map<String,Object> me(UUID id){return repo.me(id);}
    public void preferences(UUID id,Accounts.Preferences body){repo.preferences(id,body.language(),body.currency().name());}
    public void resend(UUID id,String ip){limits.check("verification",ip,id.toString());lifecycle.resend(id);}
    public void verify(UUID id,String code){lifecycle.verify(id,code);}
    public void forgot(String email,String ip){email=email.toLowerCase(Locale.ROOT);limits.check("forgot",ip,email);lifecycle.forgot(email);}
    public void reset(Accounts.Reset body,String ip){limits.check("reset",ip,Sessions.hash(body.code()));lifecycle.reset(body.code(),body.password());}
    public void change(UUID id,Accounts.Change body,String ip){limits.check("confirm",ip,id.toString());lifecycle.change(id,body.currentPassword(),body.password());}
    public void delete(UUID id,Accounts.Delete body,String ip){limits.check("confirm",ip,id.toString());lifecycle.remove(id,body.currentPassword());}
}

