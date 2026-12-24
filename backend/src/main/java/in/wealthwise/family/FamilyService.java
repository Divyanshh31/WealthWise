package in.wealthwise.family;
import in.wealthwise.common.ScopeAccess;
import in.wealthwise.common.Audit;
import in.wealthwise.common.Problems;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class FamilyService {
    private final FamilyRepository repo; private final ScopeAccess scope;private final Audit audit;
    public FamilyService(FamilyRepository repo,ScopeAccess scope,Audit audit){this.repo=repo;this.scope=scope;this.audit=audit;}
    private UUID admin(UUID me){
        UUID f=scope.family(me,true);
        if(!Set.of("OWNER","ADMIN").contains(repo.role(f,me).orElse("")))throw new Problems.Failure(403,"FORBIDDEN");return f;
    }
    public Map<String,Object> info(UUID me){
        var list=repo.membership(me);Map<String,Object> result=new HashMap<>();result.put("me",me);
        if(!list.isEmpty()){
            var row=list.getFirst();result.putAll(row);UUID family=(UUID)row.get("family");
            if(Boolean.TRUE.equals(row.get("accepted")))result.put("members",repo.members(family));
            if(me.equals(row.get("creator")))result.put("pending",repo.invitations(family));
        }else{
            var invites=repo.invitationsFor(me);
            if(!invites.isEmpty()){result.putAll(invites.getFirst());result.put("accepted",false);}
        }
        return result;
    }
    public void create(UUID me,String name){
        UUID f=UUID.randomUUID();repo.create(f,name.strip(),me);enroll(me,f,"OWNER");audit.log(me,"FAMILY_CREATED",f);
    }
    private void enroll(UUID account,UUID f,String role){
        try{repo.enroll(account,f,role);}catch(DuplicateKeyException e){throw new Problems.Failure(409,"CONFLICT");}
    }
    public void invite(UUID me,String email){
        UUID f=admin(me);repo.lock(f);repo.invite(f,email.toLowerCase(Locale.ROOT));audit.log(me,"FAMILY_INVITED",f);
    }
    public void accept(UUID me,UUID family){
        if(!repo.accept(family,me))throw new Problems.Failure(403,"FAMILY_INVITE_REQUIRED");enroll(me,family,"MEMBER");audit.log(me,"FAMILY_JOINED",family);
    }
    public void remove(UUID me,UUID account){
        UUID managed=me.equals(account)?null:admin(me);
        if(managed!=null&&repo.cancel(managed,account)){audit.log(me,"INVITE_CANCELLED",managed);return;}
        var found=repo.memberFamily(account);
        if(me.equals(account)&&found.isEmpty()){
            var invitation=info(me).get("family");if(invitation==null)throw new Problems.Failure(404,"INVITE_NOT_FOUND");
            repo.decline((UUID)invitation,me);audit.log(me,"INVITE_DECLINED",(UUID)invitation);return;
        }
        UUID f=found.orElseThrow(()->new Problems.Failure(404,"NOT_FOUND"));
        if(managed!=null&&!managed.equals(f))throw new Problems.Failure(403,"FORBIDDEN");
        if(managed!=null&&"ADMIN".equals(repo.role(f,me).orElse(""))&&Set.of("OWNER","ADMIN").contains(repo.role(f,account).orElse("")))throw new Problems.Failure(403,"FORBIDDEN");
        if(account.equals(repo.creator(f)))throw new Problems.Failure(400,"VALIDATION_FAILED");
        repo.leave(account,f);audit.log(me,me.equals(account)?"FAMILY_LEFT":"MEMBER_REMOVED",f);
    }
    private UUID owner(UUID me){
        var f=scope.family(me,true);if(!"OWNER".equals(repo.role(f,me).orElse("")))throw new Problems.Failure(403,"OWNER_REQUIRED");repo.lock(f);return f;
    }
    public void setRole(UUID me,UUID account,String role){
        UUID f=owner(me);
        if(account.equals(me)||!Set.of("ADMIN","MEMBER","VIEWER").contains(role))throw new Problems.Failure(400,"VALIDATION_FAILED");
        if(!repo.setRole(f,account,role))throw new Problems.Failure(404,"MEMBER_NOT_FOUND");audit.log(me,"ROLE_CHANGED",account);
    }
    public void transfer(UUID me,UUID account){
        UUID f=owner(me);
        if(account.equals(me)||repo.role(f,account).isEmpty())throw new Problems.Failure(400,"INVALID_SUCCESSOR");
        repo.transfer(f,me,account);audit.log(me,"OWNERSHIP_TRANSFER",f);
    }
    public void close(UUID me){UUID f=owner(me);repo.close(f);audit.log(me,"FAMILY_CLOSED",f);}
}