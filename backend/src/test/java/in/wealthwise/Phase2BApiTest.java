package in.wealthwise;

import in.wealthwise.finance.*;
import in.wealthwise.finance.FinanceTypes.Currency;
import in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.finance.CurrencyService.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.*;
import java.math.*;
import java.sql.Timestamp;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:phase2b;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","spring.datasource.password=test"})
@AutoConfigureMockMvc
class Phase2BApiTest {
    @Autowired MockMvc api;@Autowired ObjectMapper json;@Autowired JdbcTemplate db;@Autowired JwtEncoder encoder;@Autowired CurrencyService fx;
    record Person(UUID id,String auth){}
    Person person(){
        UUID id=UUID.randomUUID(),sess=UUID.randomUUID();Instant now=Instant.now();
        db.update("insert into accounts(id,email,password_hash,verified_at) values(?,?,?,current_timestamp)",id,id+"@example.test","test-only");
        db.update("insert into auth_sessions(id,account,expires_at) values(?,?,?)",sess,id,Timestamp.from(now.plusSeconds(600)));
        var claim=JwtClaimsSet.builder().issuer("wealthwise-local").subject(id.toString()).id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(600)).claim("sid",sess.toString()).build();
        return new Person(id,"Bearer "+encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claim)).getTokenValue());
    }
    UUID family(Person owner){
        UUID f=UUID.randomUUID();db.update("insert into families values(?,?,?)",f,"Test family",owner.id);
        join(f,owner,"OWNER");return f;
    }
    void join(UUID family,Person user,String role){db.update("insert into members(account,family,accepted,role) values(?,?,true,?)",user.id,family,role);}
    String tx(String description,String amount,String category){return "{\"description\":\""+description+"\",\"amount\":"+amount+",\"currency\":\"INR\",\"kind\":\"EXPENSE\",\"date\":\"2026-12-24\",\"category\":\""+category+"\"}";}
    JsonNode add(Person p,String resource,String scope,String body)throws Exception{
        return json.readTree(api.perform(post("/api/v1/"+resource).param("scope",scope).header("Authorization",p.auth).contentType("application/json").content(body)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }
    @Test void manualCurrencyRoundTripAndMissingRates()throws Exception{
        var owner=person();var member=person();var outsider=person();UUID family=family(owner);join(family,member,"MEMBER");
        String rate="{\"currency\":\"USD\",\"rate\":80,\"source\":\"Synthetic fixture\",\"asOf\":\"2026-12-01\"}";
        add(owner,"exchange-rates","family",rate);add(owner,"exchange-rates","personal",rate.replace("80,","40,"));
        add(owner,"transactions","family",tx("Shared synthetic", "8000","Food"));add(outsider,"transactions","personal",tx("Own synthetic","120","Food"));
        var provider=fx.provider(owner.id,true);var providerMember=fx.provider(member.id,true);
        var converted=fx.convert(new Value(new BigDecimal("8000"),Currency.INR,LocalDate.parse("2026-12-24")),Currency.USD,provider);
        assertEquals(new BigDecimal("100.00"),converted.amount());
        assertEquals(new BigDecimal("100.00"),fx.convert(new Value(new BigDecimal("8000"),Currency.INR,LocalDate.parse("2026-12-24")),Currency.USD,providerMember).amount());
        assertEquals(new BigDecimal("8000.00"),fx.convert(new Value(converted.amount(),Currency.USD,LocalDate.parse("2026-12-24")),Currency.INR,provider).amount());
        api.perform(get("/api/v1/dashboard").param("scope","family").param("month","2026-12").param("displayCurrency","USD").header("Authorization",member.auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.selected.expenses.amount").value(100.0)).andExpect(jsonPath("$.selected.expenses.rateSource").exists()).andExpect(jsonPath("$.combinedAvailable").value(true));
        api.perform(get("/api/v1/dashboard").param("month","2026-12").param("displayCurrency","USD").header("Authorization",outsider.auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.combinedAvailable").value(false)).andExpect(jsonPath("$.selected.expenses.amount").isEmpty()).andExpect(jsonPath("$.selected.expenses.subtotals.INR").value(120.0));
        api.perform(get("/api/v1/dashboard").param("scope","family").param("month","2026-12").header("Authorization",outsider.auth)).andExpect(status().isForbidden());
    }
    @Test void viewerAdminAndOwnerMatrix()throws Exception{
        var owner=person();var admin=person();var viewer=person();var other=person();UUID f=family(owner);join(f,admin,"ADMIN");join(f,viewer,"VIEWER");join(f,other,"MEMBER");
        String id=add(owner,"transactions","family",tx("Shared","100","Food")).path("id").asText();
        api.perform(get("/api/v1/transactions/"+id).param("scope","family").header("Authorization",viewer.auth)).andExpect(status().isOk());
        api.perform(post("/api/v1/transactions").param("scope","family").header("Authorization",viewer.auth).contentType("application/json").content(tx("No write","10","Food"))).andExpect(status().isForbidden());
        api.perform(post("/api/family/invite").header("Authorization",viewer.auth).contentType("application/json").content("{\"name\":\"guest@example.test\"}")).andExpect(status().isForbidden());
        api.perform(post("/api/family/invite").header("Authorization",admin.auth).contentType("application/json").content("{\"name\":\"guest@example.test\"}")).andExpect(status().isOk());
        api.perform(delete("/api/v1/family").header("Authorization",admin.auth)).andExpect(status().isForbidden());
        api.perform(post("/api/v1/family/transfer").header("Authorization",admin.auth).contentType("application/json").content("{\"accountId\":\""+other.id+"\"}")).andExpect(status().isForbidden());
        api.perform(patch("/api/v1/family/members/"+other.id+"/role").header("Authorization",owner.auth).contentType("application/json").content("{\"role\":\"VIEWER\"}")).andExpect(status().isOk());
        api.perform(delete("/api/family/"+viewer.id).header("Authorization",admin.auth)).andExpect(status().isOk());
        api.perform(get("/api/v1/dashboard").param("scope","family").header("Authorization",viewer.auth)).andExpect(status().isForbidden());
        api.perform(post("/api/v1/family/transfer").header("Authorization",owner.auth).contentType("application/json").content("{\"accountId\":\""+admin.id+"\"}")).andExpect(status().isOk());
        assertEquals(admin.id,db.queryForObject("select creator from families where id=?",UUID.class,f));
        assertEquals("OWNER",db.queryForObject("select role from members where account=?",String.class,admin.id));
        api.perform(delete("/api/v1/family").header("Authorization",owner.auth)).andExpect(status().isForbidden());
        api.perform(delete("/api/v1/family").header("Authorization",admin.auth)).andExpect(status().isOk());
        api.perform(get("/api/v1/transactions/"+id).header("Authorization",owner.auth)).andExpect(status().isOk());
    }
    @Test void transactionFiltersCursorAndLearnedLabel()throws Exception{
        var owner=person();var other=person();
        var a=add(owner,"transactions","personal",tx("Fixture A","100","Food"));var b=add(owner,"transactions","personal",tx("Fixture B","300","Bills"));add(owner,"transactions","personal",tx("Fixture C","200","Food"));add(other,"transactions","personal",tx("Fixture other","900","Food"));
        var first=json.readTree(api.perform(get("/api/v1/transactions").param("sort","amount_desc").param("size","1").param("q","Fixture").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].id").value(b.path("id").asText())).andReturn().getResponse().getContentAsString());
        api.perform(get("/api/v1/transactions").param("sort","amount_desc").param("size","1").param("cursor",first.path("nextCursor").asText()).header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.items[0].data.amount").value(200.0));
        api.perform(get("/api/v1/transactions").param("category","Food").param("from","2026-12-01").param("to","2026-12-31").param("kind","EXPENSE").param("currency","INR").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(2));
        api.perform(put("/api/v1/transactions/"+a.path("id").asText()).header("Authorization",owner.auth).header("If-Match","0").contentType("application/json").content(tx("Fixture A","100","Shopping"))).andExpect(status().isOk());
        assertEquals("Shopping",db.queryForObject("select category from transaction_labels where transaction_id=? and owner_id=?",String.class,UUID.fromString(a.path("id").asText()),owner.id));
        api.perform(get("/api/v1/transactions").param("size","101").header("Authorization",owner.auth)).andExpect(status().isBadRequest());
        api.perform(get("/api/v1/transactions").param("cursor","invalid").header("Authorization",owner.auth)).andExpect(status().isBadRequest());
    }
    @Test void opsHealthAndRequestId()throws Exception{
        api.perform(get("/actuator/health").header("X-Request-Id","fixture-id")).andExpect(status().isOk()).andExpect(header().string("X-Request-Id","fixture-id"));
        api.perform(get("/actuator/info")).andExpect(status().isUnauthorized());
        api.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
    }
    @Test void calculationScopesAndPortfolioWeightedAverage()throws Exception{
        var owner=person();var other=person();UUID family=family(owner);join(family,other,"MEMBER");
        String goal=add(owner,"goals","family","{\"name\":\"Trip\",\"amount\":1000,\"saved\":100,\"extra\":100}").path("id").asText();
        String loan=add(owner,"loans","family","{\"name\":\"Loan\",\"amount\":1500000,\"rate\":8,\"months\":120,\"date\":\"2026-12-24\"}").path("id").asText();
        add(owner,"budgets","family","{\"name\":\"Food\",\"amount\":500,\"threshold\":80,\"date\":\"2026-12\"}");
        add(owner,"transactions","family",tx("Food","450","Food"));
        add(owner,"trades","family","{\"name\":\"SYNTH\",\"amount\":100,\"side\":\"Buy\",\"qty\":2,\"date\":\"2026-12-01\"}");
        add(owner,"trades","family","{\"name\":\"SYNTH\",\"amount\":200,\"side\":\"Buy\",\"qty\":2,\"date\":\"2026-12-02\"}");
        add(owner,"trades","family","{\"name\":\"SYNTH\",\"amount\":220,\"side\":\"Sell\",\"qty\":1,\"date\":\"2026-12-03\"}");
        var outsider=person();
        api.perform(get("/api/v1/budgets/status").param("scope","family").param("month","2026-12").header("Authorization",other.auth)).andExpect(status().isOk()).andExpect(jsonPath("$[0].alert").value(true));
        api.perform(get("/api/v1/goals/"+goal+"/projection").param("scope","family").header("Authorization",other.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.months").value(9));
        api.perform(get("/api/v1/debts/schedule/"+loan).param("scope","family").header("Authorization",other.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.debt.monthlyPaymentInr").value(18199.14));
        api.perform(get("/api/v1/portfolio").param("scope","family").header("Authorization",other.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.holdings[0].cost").value(450.0)).andExpect(jsonPath("$.holdings[0].realized").value(70.0));
        for(String route:List.of("/api/v1/budgets/status?month=2026-12","/api/v1/goals/"+goal+"/projection","/api/v1/debts/schedule/"+loan,"/api/v1/portfolio"))
            api.perform(get(route).param("scope","family").header("Authorization",outsider.auth)).andExpect(status().isForbidden());
        api.perform(get("/api/v1/goals/"+goal+"/projection").header("Authorization",outsider.auth)).andExpect(status().isNotFound());
    }

}