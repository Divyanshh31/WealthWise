package in.wealthwise.documents;
import in.wealthwise.common.ScopeAccess;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.stereotype.Repository;
import java.util.*;
import java.sql.ResultSet;
import java.sql.SQLException;

@Repository
public class DocumentRepository {
    final JdbcTemplate db; final ObjectMapper json;
    public DocumentRepository(JdbcTemplate db,ObjectMapper json){this.db=db;this.json=json;}
    public record Chunk(UUID id,UUID documentId,String name,int page,Integer charStart,Integer charEnd,String text,double score){}
    private static String filter(ScopeAccess.Scope s){
        return s.family()==null?"c.owner_id=? and c.family is null and d.owner_id=c.owner_id and d.family is null":"c.family=? and c.family in (select family from members where account=? and accepted=true) and d.family=c.family and d.owner_id=c.owner_id";
    }
    private static Object[] prepend(Object first,Object[] rest){var a=new ArrayList<Object>();a.add(first);a.addAll(Arrays.asList(rest));return a.toArray();}
    private static final String SELECT="select c.id,c.document_id,c.owner_id,d.name,c.page,c.text,c.char_start,c.char_end";
    private static final String JOIN=" from document_chunks c join documents d on c.document_id=d.id where ";
    private Chunk chunk(ResultSet r)throws SQLException{return new Chunk(r.getObject("id",UUID.class),r.getObject("document_id",UUID.class),r.getString("name"),r.getInt("page"),r.getObject("char_start",Integer.class),r.getObject("char_end",Integer.class),r.getString("text"),r.getDouble("score"));}
    public List<Map<String,Object>> pages(ScopeAccess.Scope s) {
        return db.query(SELECT+JOIN+filter(s)+" order by c.created_at desc,c.id",(r,i)->{
            JsonNode data=json.createObjectNode().put("name",r.getString("name")).put("page",r.getInt("page")).put("text",r.getString("text"));
            return Map.<String,Object>of("id",r.getObject("id",UUID.class),"owner_id",r.getObject("owner_id",UUID.class),"kind","page","data",data);
        },s.args());
    }
    public record Excerpt(String document,int page,String text){}
    public Optional<Excerpt> excerpt(ScopeAccess.Scope s,UUID chunkId){
        return db.query(SELECT+JOIN+filter(s)+" and c.id=?",
            (r,i)->new Excerpt(r.getString("name"),r.getInt("page"),r.getString("text")),s.args(chunkId)).stream().findFirst();
    }

    public void lockOwner(UUID owner){db.queryForObject("select id from accounts where id=? for update",UUID.class,owner);}
    public long storedChars(UUID owner){return db.queryForObject("select coalesce(sum(length(text)),0) from document_chunks where owner_id=?",Long.class,owner);}
    public UUID create(ScopeAccess.Scope s,String name){UUID doc=UUID.randomUUID();db.update("insert into documents(id,owner_id,family,name) values(?,?,?,?)",doc,s.owner(),s.family(),name);return doc;}
    public UUID insertChunk(ScopeAccess.Scope s,UUID doc,int page,String text,Integer start,Integer end){
        UUID id=UUID.randomUUID();db.update("insert into document_chunks(id,owner_id,family,document_id,page,text,char_start,char_end) values(?,?,?,?,?,?,?,?)",id,s.owner(),s.family(),doc,page,text,start,end);return id;
    }
    public UUID insert(ScopeAccess.Scope s,String name,int page,String text){
        var rows=db.queryForList("select id from documents where "+s.filter()+" and owner_id=? and name=? order by created_at,id",UUID.class,s.args(s.owner(),name));
        return insertChunk(s,rows.isEmpty()?create(s,name):rows.getFirst(),page,text,null,null);
    }
    public boolean deleteOwned(UUID owner,UUID id){
        var rows=db.queryForList("select document_id from document_chunks where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true and role<>'VIEWER'))",UUID.class,owner,id,owner);
        if(rows.isEmpty())return false;
        if(db.update("delete from document_chunks where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true and role<>'VIEWER'))",owner,id,owner)!=1)return false;
        db.update("delete from documents where owner_id=? and id=? and not exists(select 1 from document_chunks where document_id=documents.id)",owner,rows.getFirst());return true;
    }
    public boolean postgres(){return Boolean.TRUE.equals(db.execute((ConnectionCallback<Boolean>)c->c.getMetaData().getDatabaseProductName().equals("PostgreSQL")));}
    public boolean vectorAvailable(){
        if(!postgres())return false;
        return db.queryForObject("select count(*) from information_schema.columns where table_schema=current_schema() and table_name='document_chunks' and column_name='embedding'",Integer.class)>0;
    }
    public void embedding(ScopeAccess.Scope s,UUID id,String model,String vector){
        db.update("update document_chunks set embedding=cast(? as vector),embedding_model=? where id=? and owner_id=? and "+s.filter(),prepend(vector,prepend(model,prepend(id,prepend(s.owner(),s.args())))));
    }
    public List<Chunk> ranked(ScopeAccess.Scope s,Set<String> terms,int max){
        if(terms.isEmpty())return List.of();
        if(postgres()){
            String query=String.join(" | ",terms);
            return db.query(SELECT+",ts_rank_cd(c.search_vector,to_tsquery('simple',?)) as score"+JOIN+filter(s)+" and c.search_vector @@ to_tsquery('simple',?) order by score desc,c.id limit ?",(r,i)->chunk(r),prepend(query,s.args(query,max)));
        }
        // H2-only deterministic test fallback, scoped before ranking.
        var rows=db.query(SELECT+",0.0 as score"+JOIN+filter(s)+" order by c.id limit 4000",(r,i)->chunk(r),s.args());
        return rows.stream().map(r->{
            Set<String> words=new HashSet<>(in.wealthwise.planning.Models.words(r.text()));
            double score=terms.stream().filter(words::contains).count()/Math.sqrt(20.0+words.size());
            return new Chunk(r.id(),r.documentId(),r.name(),r.page(),r.charStart(),r.charEnd(),r.text(),score);
        }).filter(r->r.score()>0).sorted(Comparator.comparingDouble(Chunk::score).reversed().thenComparing(Chunk::id)).limit(max).toList();
    }
    public List<Chunk> vectors(ScopeAccess.Scope s,String model,String embedding,int dimensions,int max){
        if(!vectorAvailable())return List.of();
        return db.query(SELECT+",1-(c.embedding <=> cast(? as vector)) as score"+JOIN+filter(s)+" and c.embedding is not null and c.embedding_model=? and vector_dims(c.embedding)=? order by c.embedding <=> cast(? as vector),c.id limit ?",(r,i)->chunk(r),prepend(embedding,s.args(model,dimensions,embedding,max)));
    }
}

