package db.migration;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import java.sql.Connection;

public final class V7__document_retrieval extends BaseJavaMigration {
    public static void apply(Connection c)throws Exception{
        try(var s=c.createStatement()){
            // Old overlapping chunks did not retain reliable original character offsets.
            // Leave them null rather than inventing positions; new uploads record offsets.
            s.execute("alter table document_chunks add column char_start integer check(char_start>=0)");
            s.execute("alter table document_chunks add column char_end integer check(char_end>=char_start)");
            s.execute("create index document_chunks_parent_page on document_chunks(document_id,page,char_start)");
            if(c.getMetaData().getDatabaseProductName().equals("PostgreSQL")){
                s.execute("alter table document_chunks add column search_vector tsvector generated always as (to_tsvector('simple',text)) stored");
                s.execute("create index document_chunks_fts on document_chunks using gin(search_vector)");
                boolean available;
                try(var rs=s.executeQuery("select count(*) from pg_available_extensions where name='vector'")){rs.next();available=rs.getInt(1)>0;}
                if(available){
                    s.execute("create extension if not exists vector");
                    s.execute("alter table document_chunks add column embedding vector");
                    s.execute("alter table document_chunks add column embedding_model varchar(120)");
                }
            }
        }
    }
    @Override public void migrate(Context c)throws Exception{apply(c.getConnection());}
}

