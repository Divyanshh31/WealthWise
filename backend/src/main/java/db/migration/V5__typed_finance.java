package db.migration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import java.sql.*;
import java.math.*;
import java.time.*;
import java.util.*;

/** V5: preserve legacy items as an archive; migrate all rows into typed relations. */
public final class V5__typed_finance extends BaseJavaMigration {
    private static final String BASE = """
        id uuid primary key,
        owner_id uuid not null references accounts(id) on delete cascade,
        family uuid references families(id) on delete cascade,
        created_at timestamp with time zone not null default current_timestamp,
        updated_at timestamp with time zone not null default current_timestamp,
        version bigint not null default 0 check(version>=0)
        """;
    private static final String MONEY = "numeric(18,2)";
    private static final String POS = MONEY + " not null check(%s>0)";
    private static final String NONNEG = MONEY + " not null check(%s>=0)";
    private static final String NAME = "name text not null check(length(trim(name))>0)";
    private static final String RATE = "numeric(10,6) not null check(rate between 0 and 100)";
    static String table(String name,String fields){return "create table "+name+"("+BASE+","+fields+")";}
    public static void apply(Connection conn) throws Exception {
        var definitions=new LinkedHashMap<String,String>();
        definitions.put("goals",NAME+",amount "+POS.formatted("amount")+",saved "+NONNEG.formatted("saved")+",extra "+NONNEG.formatted("extra"));
        definitions.put("goal_contributions","goal_id uuid not null references goals(id) on delete cascade,amount "+POS.formatted("amount"));
        definitions.put("budgets",NAME+",amount "+POS.formatted("amount")+",threshold numeric(7,4) not null check(threshold between 0 and 100),budget_month date not null");
        definitions.put("loans",NAME+",amount "+POS.formatted("amount")+",rate "+RATE+",months integer not null check(months between 1 and 600),due_date date not null");
        definitions.put("credit_cards",NAME+",amount "+POS.formatted("amount")+",credit_limit "+POS.formatted("credit_limit")+",rate "+RATE+",payment "+POS.formatted("payment")+",due_date date not null");
        definitions.put("trades",NAME+",amount "+POS.formatted("amount")+",side varchar(4) not null check(side in ('Buy','Sell')),qty numeric(18,8) not null check(qty>0),trade_date date not null");
        definitions.put("price_quotes",NAME+",amount "+POS.formatted("amount")+",as_of date not null");
        definitions.put("exchange_rates","currency varchar(3) not null check(currency in ('INR','USD','GBP','EUR','JPY','AED','CAD','AUD')),rate numeric(18,8) not null check(rate>0),source varchar(120) not null,as_of date not null");
        definitions.put("documents",NAME);
        definitions.put("document_chunks","document_id uuid not null references documents(id) on delete cascade,page integer not null check(page>0),text text not null");
        try(var sql=conn.createStatement()){
            for(var e:definitions.entrySet()){
                sql.execute(table(e.getKey(),e.getValue()));
                sql.execute("create index "+e.getKey()+"_scope on "+e.getKey()+"(owner_id,family)");
                sql.execute("create index "+e.getKey()+"_family on "+e.getKey()+"(family)");
            }
            sql.execute("alter table ledger add column updated_at timestamp with time zone not null default current_timestamp");
            sql.execute("alter table ledger add column version bigint not null default 0 check(version>=0)");
            sql.execute("update ledger set updated_at=created_at");
        }
        var mapper=new ObjectMapper();
        var docs=new HashMap<List<Object>,UUID>();
        var counts=new HashMap<String,Integer>();
        try(var s=conn.createStatement();var rows=s.executeQuery("select id,owner_id,family,kind,payload,created_at from items order by case when kind='goal' then 0 when kind='payment' then 2 else 1 end,created_at,id")){
            while(rows.next()){
                UUID id=rows.getObject("id",UUID.class), owner=rows.getObject("owner_id",UUID.class), family=rows.getObject("family",UUID.class);
                String kind=rows.getString("kind");
                JsonNode d=mapper.readTree(rows.getString("payload"));
                Object created=rows.getObject("created_at");
                switch(kind){
                    case "goal" -> insert(conn,"goals","name,amount,saved,extra",id,owner,family,created,name(d),money(d,"amount"),money(d,"saved"),money(d,"extra"));
                    case "payment" -> insert(conn,"goal_contributions","goal_id,amount",id,owner,family,created,UUID.fromString(name(d)),money(d,"amount"));
                    case "budget" -> insert(conn,"budgets","name,amount,threshold,budget_month",id,owner,family,created,name(d),money(d,"amount"),decimal(d,"threshold"),YearMonth.parse(d.get("date").asText()).atDay(1));
                    case "loan" -> insert(conn,"loans","name,amount,rate,months,due_date",id,owner,family,created,name(d),money(d,"amount"),decimal(d,"rate"),d.get("months").intValue(),date(d));
                    case "card" -> insert(conn,"credit_cards","name,amount,credit_limit,rate,payment,due_date",id,owner,family,created,name(d),money(d,"amount"),money(d,"limit"),decimal(d,"rate"),money(d,"payment"),date(d));
                    case "trade" -> insert(conn,"trades","name,amount,side,qty,trade_date",id,owner,family,created,name(d),money(d,"amount"),d.get("side").asText(),decimal(d,"qty"),date(d));
                    case "quote" -> insert(conn,"price_quotes","name,amount,as_of",id,owner,family,created,name(d),money(d,"amount"),date(d));
                    case "rate" -> insert(conn,"exchange_rates","currency,rate,source,as_of",id,owner,family,created,name(d),decimal(d,"amount"),"Legacy manual",date(d));
                    case "page" -> {
                        var key=Arrays.<Object>asList(owner,family,name(d));
                        UUID doc=docs.get(key);
                        if(doc==null){doc=UUID.randomUUID();docs.put(key,doc);insert(conn,"documents","name",doc,owner,family,created,name(d));}
                        insert(conn,"document_chunks","document_id,page,text",id,owner,family,created,doc,d.get("page").intValue(),d.get("text").asText());
                    }
                    default -> throw new SQLException("Unsupported legacy item kind: "+kind);
                }
                counts.merge(kind,1,Integer::sum);
            }
        }
        var relation=Map.of("goal","goals","payment","goal_contributions","budget","budgets","loan","loans","card","credit_cards","trade","trades","quote","price_quotes","rate","exchange_rates","page","document_chunks");
        for(var e:relation.entrySet()){
            try(var s=conn.createStatement();var rs=s.executeQuery("select count(*) from "+e.getValue())){
                rs.next(); if(rs.getInt(1)!=counts.getOrDefault(e.getKey(),0))throw new SQLException("V5 count mismatch: "+e.getValue());
            }
        }
    }
    private static String name(JsonNode node){var n=node.get("name");if(n==null||!n.isTextual()||n.asText().isBlank())throw new IllegalArgumentException("Invalid legacy name");return n.asText();}
    private static BigDecimal decimal(JsonNode n,String key){var v=n.get(key);if(v==null||!v.isNumber())throw new IllegalArgumentException("Invalid legacy numeric value: "+key);return v.decimalValue();}
    private static BigDecimal money(JsonNode n,String key){return decimal(n,key).setScale(2,RoundingMode.HALF_EVEN);}
    private static LocalDate date(JsonNode n){return LocalDate.parse(n.get("date").asText());}
    private static void insert(Connection c,String table,String fields,UUID id,UUID owner,UUID family,Object created,Object... args)throws SQLException{
        String placeholders=String.join(",",Collections.nCopies(args.length+5,"?"));
        try(var ps=c.prepareStatement("insert into "+table+"(id,owner_id,family,created_at,updated_at,"+fields+") values("+placeholders+")")){
            ps.setObject(1,id);ps.setObject(2,owner);ps.setObject(3,family);ps.setObject(4,created);ps.setObject(5,created);
            for(int i=0;i<args.length;i++)ps.setObject(i+6,args[i]);
            ps.executeUpdate();
        }
    }
    @Override public void migrate(Context context)throws Exception{apply(context.getConnection());}
}

