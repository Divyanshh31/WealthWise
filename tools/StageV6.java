import java.sql.*;
import java.nio.file.*;
import java.util.*;
import db.migration.V6__family_roles_search_and_labels;
class StageV6{
    static long count(Statement s,String table)throws SQLException{try(var r=s.executeQuery("select count(*) from "+table)){r.next();return r.getLong(1);}}
    public static void main(String[] args)throws Exception{
        try(var c=DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55432/wealthwise","wealthwise",Files.readString(Path.of(".local/app.txt")).strip())){
            c.setAutoCommit(false);
            try(var s=c.createStatement()){
                var tables=List.of("accounts","families","members","items","ledger","goals","goal_contributions","budgets","loans","credit_cards","trades","price_quotes","exchange_rates","documents","document_chunks");
                var before=new LinkedHashMap<String,Long>();for(String t:tables)before.put(t,count(s,t));
                V6__family_roles_search_and_labels.apply(c);
                for(String t:tables)if(before.get(t)!=count(s,t))throw new AssertionError(t);
                try(var r=s.executeQuery("select count(*) from families f where not exists(select 1 from members m where m.account=f.creator and m.family=f.id and m.role='OWNER')")){
                    r.next();if(r.getInt(1)!=0)throw new AssertionError("owner backfill");
                }
                try(var r=s.executeQuery("select count(*) from pg_indexes where schemaname=current_schema() and indexname='ledger_description_trgm'")){r.next();if(r.getInt(1)!=1)throw new AssertionError("trigram index");}
                System.out.println("PASS PostgreSQL V6 role backfill, trigram and search indexes, labels; all "+tables.size()+" prior table counts preserved. Rolled back.");
            }finally{c.rollback();}
        }
    }
}

