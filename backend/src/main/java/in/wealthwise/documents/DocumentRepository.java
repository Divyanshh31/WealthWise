package in.wealthwise.documents;
import in.wealthwise.common.ScopeAccess;
import in.wealthwise.common.Problems;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Repository
public class DocumentRepository {
    final JdbcTemplate db; final ObjectMapper json;
    public DocumentRepository(JdbcTemplate db,ObjectMapper json){this.db=db;this.json=json;}
    public List<Map<String,Object>> pages(ScopeAccess.Scope s) {
        String filter=s.family()==null?"c.owner_id=? and c.family is null and d.owner_id=c.owner_id and d.family is null":"c.family=? and c.family in (select family from members where account=? and accepted=true) and d.family=c.family and d.owner_id=c.owner_id";
        return db.query("select c.id,c.owner_id,d.name,c.page,c.text from document_chunks c join documents d on c.document_id=d.id where "+filter+" order by c.created_at desc,c.id",(r,i)->{
            JsonNode data=json.createObjectNode().put("name",r.getString("name")).put("page",r.getInt("page")).put("text",r.getString("text"));
            return Map.<String,Object>of("id",r.getObject("id",UUID.class),"owner_id",r.getObject("owner_id",UUID.class),"kind","page","data",data);
        },s.args());
    }
    public UUID insert(ScopeAccess.Scope s,String name,int page,String text){
        var rows=db.queryForList("select id from documents where "+s.filter()+" and owner_id=? and name=? order by created_at,id",UUID.class,s.args(s.owner(),name));
        UUID doc=rows.isEmpty()?UUID.randomUUID():rows.getFirst();
        if(rows.isEmpty())db.update("insert into documents(id,owner_id,family,name) values(?,?,?,?)",doc,s.owner(),s.family(),name);
        UUID id=UUID.randomUUID();db.update("insert into document_chunks(id,owner_id,family,document_id,page,text) values(?,?,?,?,?,?)",id,s.owner(),s.family(),doc,page,text);return id;
    }
    public boolean deleteOwned(UUID owner,UUID id){
        var rows=db.queryForList("select document_id from document_chunks where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true and role<>'VIEWER'))",UUID.class,owner,id,owner);
        if(rows.isEmpty())return false;
        if(db.update("delete from document_chunks where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true and role<>'VIEWER'))",owner,id,owner)!=1)return false;
        db.update("delete from documents where owner_id=? and id=? and not exists(select 1 from document_chunks where document_id=documents.id)",owner,rows.getFirst());
        return true;
    }
}

