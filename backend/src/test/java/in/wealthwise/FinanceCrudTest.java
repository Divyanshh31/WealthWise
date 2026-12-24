package in.wealthwise;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.*;
import java.time.Instant;
import java.sql.Timestamp;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:phase2a;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","spring.datasource.password=test"})
@AutoConfigureMockMvc
class FinanceCrudTest {
    @Autowired MockMvc api; @Autowired ObjectMapper json; @Autowired JdbcTemplate db; @Autowired JwtEncoder encoder;
    record Person(UUID id,String auth){}
    Person person(){
        UUID id=UUID.randomUUID(),sess=UUID.randomUUID();Instant now=Instant.now();
        db.update("insert into accounts(id,email,password_hash,verified_at) values(?,?,?,current_timestamp)",id,id+"@example.test","test-only");
        db.update("insert into auth_sessions(id,account,expires_at) values(?,?,?)",sess,id,Timestamp.from(now.plusSeconds(600)));
        var claim=JwtClaimsSet.builder().issuer("wealthwise-local").subject(id.toString()).id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(600)).claim("sid",sess.toString()).build();
        return new Person(id,"Bearer "+encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claim)).getTokenValue());
    }
    JsonNode create(Person who,String resource,String scope,String body)throws Exception{
        return json.readTree(api.perform(post("/api/v1/"+resource).param("scope",scope).header("Authorization",who.auth).contentType("application/json").content(body))
            .andExpect(status().isCreated()).andExpect(header().exists("ETag")).andReturn().getResponse().getContentAsString());
    }
    String body(String resource,String goal){
        return switch(resource){
            case "transactions" -> "{\"description\":\"Groceries\",\"amount\":100.25,\"currency\":\"INR\",\"kind\":\"EXPENSE\",\"date\":\"2026-12-24\",\"category\":\"Auto\"}";
            case "goals" -> "{\"name\":\"Trip\",\"amount\":1000,\"saved\":10,\"extra\":5}";
            case "goal-contributions" -> "{\"goalId\":\""+goal+"\",\"amount\":100}";
            case "budgets" -> "{\"name\":\"Food\",\"amount\":500,\"threshold\":80,\"date\":\"2026-12\"}";
            case "loans" -> "{\"name\":\"Loan\",\"amount\":1000,\"rate\":7.5,\"months\":12,\"date\":\"2026-12-24\"}";
            case "cards" -> "{\"name\":\"Card\",\"amount\":100,\"limit\":500,\"rate\":20,\"payment\":50,\"date\":\"2026-12-24\"}";
            case "trades" -> "{\"name\":\"SYNTH\",\"amount\":200,\"side\":\"Buy\",\"qty\":2,\"date\":\"2026-12-24\"}";
            case "quotes" -> "{\"name\":\"SYNTH\",\"amount\":250,\"date\":\"2026-12-24\"}";
            case "exchange-rates" -> "{\"currency\":\"USD\",\"rate\":80.12345678,\"source\":\"Synthetic\",\"asOf\":\"2026-12-24\"}";
            default -> throw new IllegalArgumentException();
        };
    }
    @ParameterizedTest
    @ValueSource(strings={"transactions","goals","goal-contributions","budgets","loans","cards","trades","quotes","exchange-rates"})
    void authorizationAndCrud(String resource)throws Exception{
        var owner=person();var member=person();var nonmember=person();var removed=person();
        UUID family=UUID.randomUUID();
        db.update("insert into families values(?,?,?)",family,"Test family",owner.id);
        for(var p:List.of(owner,member,removed))db.update("insert into members(account,family,accepted,role) values(?,?,true,?)",p.id,family,p==owner?"OWNER":"MEMBER");
        api.perform(delete("/api/family/"+removed.id).header("Authorization",owner.auth)).andExpect(status().isOk());
        String personalGoal=resource.equals("goal-contributions")?create(owner,"goals","personal",body("goals",null)).path("id").asText():null;
        String familyGoal=resource.equals("goal-contributions")?create(owner,"goals","family",body("goals",null)).path("id").asText():null;
        String personalBody=body(resource,personalGoal),familyBody=body(resource,familyGoal);
        String path="/api/v1/"+resource;
        var personal=create(owner,resource,"personal",personalBody);String id=personal.path("id").asText();
        assertEquals(0L,personal.path("version").asLong());
        api.perform(get(path+"/"+id).header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));
        for(var p:List.of(member,nonmember,removed)){
            api.perform(get(path).header("Authorization",p.auth)).andExpect(status().isOk()).andExpect(jsonPath(resource.equals("transactions")?"$.items.length()":"$.length()").value(0));
            api.perform(get(path+"/"+id).header("Authorization",p.auth)).andExpect(status().isNotFound());
            api.perform(put(path+"/"+id).header("Authorization",p.auth).header("If-Match","0").contentType("application/json").content(personalBody)).andExpect(status().isNotFound());
            api.perform(delete(path+"/"+id).header("Authorization",p.auth)).andExpect(status().isNotFound());
            api.perform(patch(path+"/"+id+"/scope").header("Authorization",p.auth).header("If-Match","0").contentType("application/json").content("{\"scope\":\"family\"}")).andExpect(status().isNotFound());
        }
        api.perform(put(path+"/"+id).header("Authorization",owner.auth).header("If-Match","0").contentType("application/json").content(personalBody))
            .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1));
        api.perform(put(path+"/"+id).header("Authorization",owner.auth).header("If-Match","0").contentType("application/json").content(personalBody)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("VERSION_CONFLICT"));
        var familyRow=create(owner,resource,"family",familyBody);String sid=familyRow.path("id").asText();
        api.perform(get(path+"/"+sid).param("scope","family").header("Authorization",member.auth)).andExpect(status().isOk());
        api.perform(get(path).param("scope","family").header("Authorization",member.auth)).andExpect(status().isOk()).andExpect(jsonPath(resource.equals("transactions")?"$.items.length()":"$.length()").value(1));
        api.perform(put(path+"/"+sid).param("scope","family").header("Authorization",member.auth).header("If-Match","0").contentType("application/json").content(familyBody)).andExpect(status().isForbidden());
        api.perform(delete(path+"/"+sid).param("scope","family").header("Authorization",member.auth)).andExpect(status().isForbidden());
        api.perform(patch(path+"/"+sid+"/scope").param("scope","family").header("Authorization",member.auth).header("If-Match","0").contentType("application/json").content("{\"scope\":\"personal\"}")).andExpect(status().isForbidden());
        for(var p:List.of(nonmember,removed)){
            api.perform(get(path).param("scope","family").header("Authorization",p.auth)).andExpect(status().isForbidden());
            api.perform(get(path+"/"+sid).param("scope","family").header("Authorization",p.auth)).andExpect(status().isForbidden());
            api.perform(post(path).param("scope","family").header("Authorization",p.auth).contentType("application/json").content(familyBody)).andExpect(status().isForbidden());
            api.perform(put(path+"/"+sid).param("scope","family").header("Authorization",p.auth).header("If-Match","0").contentType("application/json").content(familyBody)).andExpect(status().isForbidden());
            api.perform(delete(path+"/"+sid).param("scope","family").header("Authorization",p.auth)).andExpect(status().isForbidden());
            api.perform(patch(path+"/"+sid+"/scope").param("scope","family").header("Authorization",p.auth).header("If-Match","0").contentType("application/json").content("{\"scope\":\"personal\"}")).andExpect(status().isForbidden());
        }
        var memberRow=create(member,resource,"family",familyBody);String mid=memberRow.path("id").asText();
        api.perform(put(path+"/"+mid).param("scope","family").header("Authorization",member.auth).header("If-Match","0").contentType("application/json").content(familyBody)).andExpect(status().isOk());
        api.perform(delete(path+"/"+mid).param("scope","family").header("Authorization",owner.auth)).andExpect(status().isForbidden());
        api.perform(delete(path+"/"+mid).param("scope","family").header("Authorization",member.auth)).andExpect(status().isNoContent());

        if(!resource.equals("goal-contributions")){
            api.perform(patch(path+"/"+id+"/scope").header("Authorization",owner.auth).header("If-Match","1").contentType("application/json").content("{\"scope\":\"family\"}")).andExpect(status().isOk());
            api.perform(get(path+"/"+id).param("scope","family").header("Authorization",member.auth)).andExpect(status().isOk());
            api.perform(patch(path+"/"+id+"/scope").param("scope","family").header("Authorization",owner.auth).header("If-Match","2").contentType("application/json").content("{\"scope\":\"personal\"}")).andExpect(status().isOk());
            api.perform(get(path+"/"+id).param("scope","family").header("Authorization",member.auth)).andExpect(status().isNotFound());
        }
        api.perform(delete(path+"/"+id).header("Authorization",owner.auth)).andExpect(status().isNoContent());
        api.perform(delete(path+"/"+sid).param("scope","family").header("Authorization",owner.auth)).andExpect(status().isNoContent());
        api.perform(get(path+"/"+id).header("Authorization",owner.auth)).andExpect(status().isNotFound());
    }
    @Test void legacyAdaptersUseTypedRecords()throws Exception{
        var owner=person();
        api.perform(post("/api/items").header("Authorization",owner.auth).contentType("application/json")
            .content("{\"kind\":\"goal\",\"shared\":false,\"data\":"+body("goals",null)+"}")).andExpect(status().isOk()).andExpect(header().exists("Deprecation"));
        api.perform(get("/api/workspace?shared=false").header("Authorization",owner.auth))
            .andExpect(status().isOk()).andExpect(header().exists("Deprecation")).andExpect(jsonPath("$.items[0].data.name").value("Trip"));
        assertEquals(0,db.queryForObject("select count(*) from items where owner_id=?",Integer.class,owner.id));
        assertEquals(1,db.queryForObject("select count(*) from goals where owner_id=?",Integer.class,owner.id));
        api.perform(post("/api/v1/goals").header("Authorization",owner.auth).contentType("application/json").content("{\"name\":\"bad\",\"amount\":-1,\"saved\":0,\"extra\":0}")).andExpect(status().isBadRequest());
    }
    @Test void contributionMovesWithGoalAndCannotCrossScopesIndependently()throws Exception{
        var owner=person();UUID f=UUID.randomUUID();db.update("insert into families values(?,?,?)",f,"Test family",owner.id);db.update("insert into members(account,family,accepted,role) values(?,?,true,'OWNER')",owner.id,f);
        String goal=create(owner,"goals","personal",body("goals",null)).path("id").asText();
        String contribution=create(owner,"goal-contributions","personal",body("goal-contributions",goal)).path("id").asText();
        api.perform(patch("/api/v1/goal-contributions/"+contribution+"/scope").header("Authorization",owner.auth).header("If-Match","0").contentType("application/json").content("{\"scope\":\"family\"}")).andExpect(status().isNotFound());
        api.perform(patch("/api/v1/goals/"+goal+"/scope").header("Authorization",owner.auth).header("If-Match","0").contentType("application/json").content("{\"scope\":\"family\"}")).andExpect(status().isOk());
        api.perform(get("/api/v1/goal-contributions/"+contribution).param("scope","family").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.data.goalId").value(goal));
        api.perform(delete("/api/v1/goals/"+goal).param("scope","family").header("Authorization",owner.auth)).andExpect(status().isNoContent());
        api.perform(get("/api/v1/goal-contributions/"+contribution).param("scope","family").header("Authorization",owner.auth)).andExpect(status().isNotFound());
    }
    @Test void immediateFeedPollIsIdempotent()throws Exception{
        var owner=person();
        api.perform(put("/api/test-feed?enabled=true").header("Authorization",owner.auth)).andExpect(status().isOk());
        api.perform(post("/api/test-feed").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.oneOf("0","1")));
        assertEquals(1,db.queryForObject("select count(*) from ledger where owner_id=? and bank_external_id is not null",Integer.class,owner.id));
        api.perform(post("/api/test-feed").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(content().string("0"));
        api.perform(put("/api/test-feed?enabled=false").header("Authorization",owner.auth)).andExpect(status().isOk());
        api.perform(post("/api/test-feed").header("Authorization",owner.auth)).andExpect(status().isOk()).andExpect(content().string("0"));
    }

}