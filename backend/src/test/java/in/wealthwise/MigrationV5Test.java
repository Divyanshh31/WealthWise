package in.wealthwise;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import java.sql.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class MigrationV5Test {
    @Test void copiesEveryLegacyKindAndPreservesIds() throws Exception {
        String url="jdbc:h2:mem:migrationV5;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url,"sa","").target("4").load().migrate();
        UUID owner=UUID.randomUUID(),f=UUID.randomUUID(),goal=UUID.randomUUID();
        var ids=new LinkedHashMap<String,UUID>();
        var data=new LinkedHashMap<String,String>();
        data.put("goal","{\"name\":\"Trip\",\"amount\":200,\"saved\":1,\"extra\":5}");
        data.put("payment","{\"name\":\""+goal+"\",\"amount\":15}");
        data.put("budget","{\"name\":\"Food\",\"amount\":500,\"date\":\"2026-12\",\"threshold\":80}");
        data.put("loan","{\"name\":\"Loan\",\"amount\":5000,\"rate\":7,\"months\":12,\"date\":\"2026-12-01\"}");
        data.put("card","{\"name\":\"Card\",\"amount\":100,\"limit\":500,\"rate\":20,\"payment\":10,\"date\":\"2026-12-01\"}");
        data.put("trade","{\"name\":\"Synthetic\",\"amount\":50,\"side\":\"Buy\",\"qty\":1.25,\"date\":\"2026-12-01\"}");
        data.put("quote","{\"name\":\"Synthetic\",\"amount\":60,\"date\":\"2026-12-01\"}");
        data.put("rate","{\"name\":\"USD\",\"amount\":80.12345678,\"date\":\"2026-12-01\"}");
        data.put("page","{\"name\":\"sample.txt\",\"page\":1,\"text\":\"Synthetic only\"}");
        try(var c=DriverManager.getConnection(url,"sa","")){
            try(var p=c.prepareStatement("insert into accounts(id,email,password_hash) values(?,?,?)")){
                p.setObject(1,owner);p.setString(2,"migration@example.test");p.setString(3,"fixture");p.executeUpdate();
            }
            try(var p=c.prepareStatement("insert into families values(?,?,?)")){
                p.setObject(1,f);p.setString(2,"test");p.setObject(3,owner);p.executeUpdate();
            }
            for(var entry:data.entrySet()){
                UUID id=entry.getKey().equals("goal")?goal:UUID.randomUUID();ids.put(entry.getKey(),id);
                try(var p=c.prepareStatement("insert into items(id,owner_id,family,kind,payload) values(?,?,?,?,?)")){
                    p.setObject(1,id);p.setObject(2,owner);p.setObject(3,f);p.setString(4,entry.getKey());p.setString(5,entry.getValue());p.executeUpdate();
                }
            }
        }
        Flyway.configure().dataSource(url,"sa","").target("5").load().migrate();
        var tables=Map.of("goal","goals","payment","goal_contributions","budget","budgets","loan","loans","card","credit_cards","trade","trades","quote","price_quotes","rate","exchange_rates","page","document_chunks");
        try(var c=DriverManager.getConnection(url,"sa","")){
            for(var e:tables.entrySet()){
                try(var p=c.prepareStatement("select id,owner_id,family,version from "+e.getValue());var rs=p.executeQuery()){
                    assertTrue(rs.next());assertEquals(ids.get(e.getKey()),rs.getObject("id",UUID.class));
                    assertEquals(owner,rs.getObject("owner_id",UUID.class));assertEquals(f,rs.getObject("family",UUID.class));assertEquals(0,rs.getLong("version"));assertFalse(rs.next());
                }
            }
            try(var s=c.createStatement();var r=s.executeQuery("select count(*) from items")){r.next();assertEquals(9,r.getInt(1));}
        }
    }
}

