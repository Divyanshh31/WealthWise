package in.wealthwise.common;
import org.springframework.stereotype.Service;
import in.wealthwise.family.FamilyRepository;
import java.util.*;
@Service
public class ScopeAccess {
    private final FamilyRepository repo;
    public ScopeAccess(FamilyRepository repo){this.repo=repo;}
    public record Scope(UUID owner,UUID family){
        public String filter(){return family==null?"owner_id=? and family is null":"family=? and family in (select family from members where account=? and accepted=true)";}
        public Object[] args(Object... after){
            var result=new ArrayList<Object>();result.add(family==null?owner:family);if(family!=null)result.add(owner);result.addAll(Arrays.asList(after));return result.toArray();
        }
    }
    public UUID family(UUID user,boolean mutating){
        var member=repo.acceptedMembership(user,mutating).orElseThrow(()->new Problems.Failure(403,"FAMILY_NOT_MEMBER"));
        if(mutating&&member.role().equals("VIEWER"))throw new Problems.Failure(403,"FAMILY_READ_ONLY");
        return member.family();
    }
    public Scope scope(UUID user,boolean shared,boolean mutating){return new Scope(user,shared?family(user,mutating):null);}
}

