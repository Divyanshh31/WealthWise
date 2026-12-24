import java.sql.*;
import java.nio.file.*;
import java.util.*;
import db.migration.V7__document_retrieval;
class StageV7 {
    public static void main(String[] args)throws Exception {
        try(var c=DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55432/wealthwise","wealthwise",Files.readString(Path.of(".local/app.txt")).strip())){
            c.setAutoCommit(false);
            try(var s=c.createStatement()){
                long before;try(var r=s.executeQuery("select count(*) from document_chunks")){r.next();before=r.getLong(1);}
                V7__document_retrieval.apply(c);
                try(var r=s.executeQuery("select count(*) from document_chunks where search_vector is not null")){r.next();if(r.getLong(1)!=before)throw new AssertionError("Existing chunk count");}
                UUID account=UUID.randomUUID(),doc=UUID.randomUUID(),chunk=UUID.randomUUID();
                try(var ps=c.prepareStatement("insert into accounts(id,email,password_hash) values(?,?,?)")){ps.setObject(1,account);ps.setString(2,account+"@example.test");ps.setString(3,"fixture");ps.executeUpdate();}
                try(var ps=c.prepareStatement("insert into documents(id,owner_id,name) values(?,?,?)")){ps.setObject(1,doc);ps.setObject(2,account);ps.setString(3,"fixture.txt");ps.executeUpdate();}
                try(var ps=c.prepareStatement("insert into document_chunks(id,owner_id,document_id,page,text,char_start,char_end) values(?,?,?,1,?,0,?)")){String text="Prepayment penalty is 2 percent.";ps.setObject(1,chunk);ps.setObject(2,account);ps.setObject(3,doc);ps.setString(4,text);ps.setInt(5,text.length());ps.executeUpdate();}
                try(var ps=c.prepareStatement("select ts_rank_cd(search_vector,to_tsquery('simple',?)) from document_chunks where owner_id=? and family is null and search_vector @@ to_tsquery('simple',?)")){ps.setString(1,"prepayment | penalty");ps.setObject(2,account);ps.setString(3,"prepayment | penalty");try(var r=ps.executeQuery()){if(!r.next()||r.getDouble(1)<=0||r.next())throw new AssertionError("Full text rank");}}
                try(var r=s.executeQuery("select count(*) from pg_indexes where schemaname=current_schema() and indexname='document_chunks_fts'")){r.next();if(r.getInt(1)!=1)throw new AssertionError("FTS index");}
                boolean vector;try(var r=s.executeQuery("select count(*) from information_schema.columns where table_schema=current_schema() and table_name='document_chunks' and column_name='embedding'")){r.next();vector=r.getInt(1)>0;}
                System.out.println("PASS PostgreSQL V7: "+before+" existing chunks retained, scoped synthetic query ranked, GIN index verified; optional vector available="+vector+"; rolled back.");
            }finally{c.rollback();}
        }
    }
}

