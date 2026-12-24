import java.util.*;
import java.sql.*;
import java.nio.file.*;
import db.migration.V5__typed_finance;

class StageMigration {
    static final Map<String,String> TABLE=Map.of("goal","goals","payment","goal_contributions","budget","budgets","loan","loans","card","credit_cards","trade","trades","quote","price_quotes","rate","exchange_rates","page","document_chunks");
    static void row(Statement s,String table,int expected)throws SQLException {
        try(var rs=s.executeQuery("select count(*) from "+table)){rs.next();if(rs.getInt(1)!=expected)throw new AssertionError(table);}
    }
    static Map<String,Integer> counts(Statement s)throws SQLException{
        var result=new TreeMap<String,Integer>();try(var rs=s.executeQuery("select kind,count(*) from items group by kind")){while(rs.next())result.put(rs.getString(1),rs.getInt(2));}return result;
    }
    public static void main(String[] args)throws Exception {
        Path base=Path.of(".");
        try(var conn=DriverManager.getConnection("jdbc:postgresql://127.0.0.1:55432/wealthwise","wealthwise",Files.readString(base.resolve(".local/app.txt")).strip())){
            conn.setAutoCommit(false);
            try(var s=conn.createStatement()){
                if(args.length>0&&args[0].equals("--rehearse-existing")){
                    var old=counts(s);
                    V5__typed_finance.apply(conn);
                    for(var e:TABLE.entrySet())row(s,e.getValue(),old.getOrDefault(e.getKey(),0));
                    row(s,"items",old.values().stream().mapToInt(Integer::intValue).sum());
                    System.out.println("PASS existing PostgreSQL V5 rehearsal: "+old.values().stream().mapToInt(Integer::intValue).sum()+" archived rows, matching target table counts; rolled back.");
                }else{
                    String schema="ww_test_"+System.currentTimeMillis();
                    s.execute("create schema "+schema);
                    s.execute("set local search_path to "+schema);
                    var scripts=Files.list(base.resolve("backend/src/main/resources/db/migration")).sorted().toList();
                    for(int i=0;i<3;i++)s.execute(Files.readString(scripts.get(i)));
                    var owner=UUID.randomUUID();var second=UUID.randomUUID();var family=UUID.randomUUID();var goal=UUID.randomUUID();
                    s.execute("insert into accounts(id,email,password_hash) values('"+owner+"','first@example.test','unused'),('"+second+"','second@example.test','unused')");
                    s.execute("insert into families values('"+family+"','test','"+owner+"')");
                    s.execute("insert into members values('"+owner+"','"+family+"',true),('"+second+"','"+family+"',false)");
                    var examples=new LinkedHashMap<String,String>();
                    examples.put("goal","{\"name\":\"Trip\",\"amount\":200,\"saved\":1,\"extra\":5}");
                    examples.put("payment","{\"name\":\""+goal+"\",\"amount\":15}");
                    examples.put("budget","{\"name\":\"Food\",\"amount\":500,\"date\":\"2026-12\",\"threshold\":80}");
                    examples.put("loan","{\"name\":\"Loan\",\"amount\":5000,\"rate\":7,\"months\":12,\"date\":\"2026-12-01\"}");
                    examples.put("card","{\"name\":\"Card\",\"amount\":100,\"limit\":500,\"rate\":20,\"payment\":10,\"date\":\"2026-12-01\"}");
                    examples.put("trade","{\"name\":\"Synthetic\",\"amount\":50,\"side\":\"Buy\",\"qty\":1.25,\"date\":\"2026-12-01\"}");
                    examples.put("quote","{\"name\":\"Synthetic\",\"amount\":60,\"date\":\"2026-12-01\"}");
                    examples.put("rate","{\"name\":\"USD\",\"amount\":80.12345678,\"date\":\"2026-12-01\"}");
                    examples.put("page","{\"name\":\"sample.txt\",\"page\":1,\"text\":\"Synthetic evidence\"}");
                    for(var e:examples.entrySet()){
                        UUID id=e.getKey().equals("goal")?goal:UUID.randomUUID();
                        try(var ps=conn.prepareStatement("insert into items(id,owner_id,family,kind,payload) values(?,?,?,?,?)")){
                            ps.setObject(1,id);ps.setObject(2,owner);ps.setObject(3,family);ps.setString(4,e.getKey());ps.setString(5,e.getValue());ps.executeUpdate();
                        }
                    }
                    s.execute(Files.readString(scripts.get(3)));
                    V5__typed_finance.apply(conn);
                    for(String table:TABLE.values())row(s,table,1);
                    row(s,"documents",1);row(s,"items",9);row(s,"accounts",2);row(s,"members",1);row(s,"family_invites",1);
                    System.out.println("PASS isolated PostgreSQL 17 V1–V5 with all nine legacy kinds, document parent, membership and invite; rolled back.");
                }
            } finally {conn.rollback();}
        }
    }
}

