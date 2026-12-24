import java.sql.*;
import java.nio.file.*;
import java.util.*;
import db.migration.V8__reports_notifications_jobs;
class StageV8 {
 static Connection connection()throws Exception{return DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55432/wealthwise","wealthwise",Files.readString(Path.of(".local/app.txt")).strip());}
 static long count(Statement s,String table)throws SQLException{try(var r=s.executeQuery("select count(*) from "+table)){r.next();return r.getLong(1);}}
 static boolean lock(Statement s)throws SQLException{try(var r=s.executeQuery("select pg_try_advisory_xact_lock(1945220,48393)")){r.next();return r.getBoolean(1);}}
 public static void main(String[] args)throws Exception{
  try(var c=connection();var other=connection()){
   c.setAutoCommit(false);other.setAutoCommit(false);
   try(var s=c.createStatement();var t=other.createStatement()){
    var tables=List.of("accounts","items","ledger","families","members","goals","budgets","documents","document_chunks","test_feeds","reminders","outbox");
    var before=new LinkedHashMap<String,Long>();for(String table:tables)before.put(table,count(s,table));
    V8__reports_notifications_jobs.apply(c);for(String table:tables)if(count(s,table)!=before.get(table))throw new AssertionError(table);
    if(count(s,"bank_consents")!=before.get("test_feeds")||count(s,"notification_preferences")!=before.get("reminders"))throw new AssertionError("backfill");
    if(!lock(s)||lock(t))throw new AssertionError("advisory lock exclusion");
    c.rollback();if(!lock(t))throw new AssertionError("advisory lock release");
    System.out.println("PASS PostgreSQL V8: preserved "+tables.size()+" prior tables, consent/preferences backfill and transaction advisory lock exclusion/release; rolled back.");
   }finally{c.rollback();other.rollback();}
  }
 }
}

