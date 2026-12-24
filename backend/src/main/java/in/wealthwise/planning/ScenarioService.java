package in.wealthwise.planning;
import in.wealthwise.common.*;
import com.fasterxml.jackson.databind.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional
public class ScenarioService {
    final ScenarioRepository repo;final ScopeAccess scopes;final Planning planning;final ObjectMapper json;
    public ScenarioService(ScenarioRepository repo,ScopeAccess scopes,Planning planning,ObjectMapper json){this.repo=repo;this.scopes=scopes;this.planning=planning;this.json=json;}
    public UUID save(UUID owner,boolean shared,String name,Planning.Scenario input){
        var s=scopes.scope(owner,shared,true);UUID id=UUID.randomUUID();
        try{repo.save(s,id,name.strip(),json.writeValueAsString(input),json.writeValueAsString(planning.plan(input)));return id;}
        catch(java.io.IOException e){throw new Problems.Failure(400,"INVALID_SCENARIO");}
    }
    @Transactional(readOnly=true) public List<Map<String,Object>> list(UUID owner,boolean shared){
        return repo.list(scopes.scope(owner,shared,false)).stream().map(row->{try{var m=new LinkedHashMap<>(row);m.put("input",json.readTree(row.get("input").toString()));m.put("result",json.readTree(row.get("result").toString()));return (Map<String,Object>)m;}catch(Exception e){throw new IllegalStateException("Invalid stored scenario");}}).toList();
    }
    public void delete(UUID owner,boolean shared,UUID id){if(!repo.delete(scopes.scope(owner,shared,true),id))throw new Problems.Failure(404,"NOT_FOUND");}
}

