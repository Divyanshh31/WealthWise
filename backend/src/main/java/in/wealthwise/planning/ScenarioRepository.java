package in.wealthwise.planning;
import in.wealthwise.common.ScopeAccess.Scope;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.*;
@Repository
public class ScenarioRepository {
    final JdbcTemplate db;public ScenarioRepository(JdbcTemplate db){this.db=db;}
    public void save(Scope s,UUID id,String name,String input,String result){db.update("insert into saved_scenarios(id,owner_id,family,name,input,result) values(?,?,?,?,?,?)",id,s.owner(),s.family(),name,input,result);}
    public List<Map<String,Object>> list(Scope s){return db.queryForList("select id,owner_id,family,name,input,result,created_at from saved_scenarios where "+s.filter()+" order by created_at desc,id",s.args());}
    public boolean delete(Scope s,UUID id){return db.update("delete from saved_scenarios where "+s.filter()+" and owner_id=? and id=?",s.args(s.owner(),id))==1;}
}

