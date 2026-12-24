package in.wealthwise;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.nio.file.Files;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.servlet.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:phase1;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.datasource.password=test"
})
@AutoConfigureMockMvc
@org.springframework.test.context.ActiveProfiles("prod")
class IdentityTest {
    @Autowired org.springframework.core.env.Environment env;
    @Autowired AuthLimits counters;
    @Autowired MockMvc api;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired Lifecycle lifecycle;
    @org.springframework.beans.factory.annotation.Value("${ww.mail-dir}") String mailbox;
    final String password="only-a-test-password";
    final String next="different-test-password";
    record Person(String email,UUID id,String auth,Cookie cookie,String sid){}
    String body(Object... pairs)throws Exception{
        Map<String,Object> values=new HashMap<>();
        for(int i=0;i<pairs.length;i+=2)values.put(pairs[i].toString(),pairs[i+1]);
        return json.writeValueAsString(values);
    }
    ResultActions postJson(String path,String data,String bearer)throws Exception{
        var req=post("/api/"+path).contentType(MediaType.APPLICATION_JSON).content(data);
        if(bearer!=null)req.header("Authorization",bearer);
        return api.perform(req);
    }
    String credentials(String email,String pass)throws Exception{return body("email",email,"password",pass);}
    String access(MvcResult r)throws Exception{
        return "Bearer "+json.readTree(r.getResponse().getContentAsString()).path("accessToken").asText();
    }
    Person user(String email)throws Exception{
        postJson("auth/register",credentials(email,password),null).andExpect(status().isCreated());
        var login=postJson("auth/login",credentials(email,password),null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.expiresIn").value(900))
            .andExpect(cookie().httpOnly(Sessions.COOKIE,true)).andExpect(cookie().secure(Sessions.COOKIE,true))
            .andExpect(cookie().path(Sessions.COOKIE,"/api/auth/refresh"))
            .andExpect(header().string("Set-Cookie",org.hamcrest.Matchers.containsString("SameSite=Strict"))).andReturn();
        var id=db.queryForObject("select id from accounts where email=?",UUID.class,email);
        var grant=json.readTree(login.getResponse().getContentAsString());
        return new Person(email,id,access(login),login.getResponse().getCookie(Sessions.COOKIE),grant.path("sessionId").asText());
    }
    String code(Person p,String purpose)throws Exception{
        var id=db.queryForObject("select id from account_tokens where account=? and purpose=? and used_at is null",
            UUID.class,p.id,purpose);
        return Files.readString(java.nio.file.Path.of(mailbox,id+".txt")).split("Code: ")[1].strip();
    }
    ResultActions refresh(Cookie cookie,String sid)throws Exception{
        return api.perform(post("/api/auth/refresh").cookie(cookie).header("X-WW-Refresh","1").header("X-WW-Session",sid));
    }
    ResultActions me(String auth)throws Exception{
        return api.perform(get("/api/me").header("Authorization",auth));
    }
    void verify(Person person)throws Exception{
        postJson("me/verify",body("code",code(person,"VERIFY")),person.auth).andExpect(status().isOk());
    }

    @Test void keyProfilesAndHeaders()throws Exception{
        var app=new WealthWise();
        var env=new MockEnvironment();
        assertThrows(IllegalStateException.class,()->app.signingKey(env));
        env.setActiveProfiles("dev");
        assertEquals(32,app.signingKey(env).getEncoded().length);
        env.setActiveProfiles("prod","dev");
        assertThrows(IllegalStateException.class,()->app.signingKey(env));
        env.setProperty("WW_JWT_SECRET","YWJj");
        assertThrows(IllegalStateException.class,()->app.signingKey(env));
        env.setProperty("WW_JWT_SECRET",Base64.getEncoder().encodeToString(new byte[48]));
        assertArrayEquals(app.signingKey(env).getEncoded(),app.signingKey(env).getEncoded());
        api.perform(get("/health")).andExpect(header().exists("Content-Security-Policy"))
            .andExpect(header().string("X-Content-Type-Options","nosniff"))
            .andExpect(header().string("Referrer-Policy","no-referrer"))
            .andExpect(header().exists("Permissions-Policy"));
        api.perform(get("/api/me")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH_REQUIRED"));
    }

    @Test void rotationIsScopedAndReuseCommitsRevocation()throws Exception{
        var a=user("rotate@example.test");var b=user("other@example.test");
        api.perform(post("/api/auth/refresh").cookie(a.cookie)).andExpect(status().isForbidden());
        refresh(a.cookie,b.sid).andExpect(status().isConflict());
        var grant=refresh(a.cookie,a.sid).andExpect(status().isOk()).andReturn();
        Cookie second=grant.getResponse().getCookie(Sessions.COOKIE);
        assertNotEquals(a.cookie.getValue(),second.getValue());
        assertEquals(1,db.queryForObject("select count(*) from refresh_tokens where account=? and token_hash=? and replaced_by is not null",
            Integer.class,a.id,Sessions.hash(a.cookie.getValue())));
        refresh(a.cookie,a.sid).andExpect(status().isUnauthorized());
        refresh(second,a.sid).andExpect(status().isUnauthorized());
        me(access(grant)).andExpect(status().isUnauthorized());
        me(b.auth).andExpect(status().isOk());
        postJson("logout","{}",b.auth).andExpect(status().isOk());
        refresh(b.cookie,b.sid).andExpect(status().isUnauthorized());
    }

    @Test void durableLogoutWithRecreatedDecoder()throws Exception{
        var a=user("persistent@example.test");
        String token=a.auth.substring(7);
        var restarted=new WealthWise();
        assertEquals(a.id.toString(),restarted.decoder(restarted.signingKey(env),db).decode(token).getSubject());
        postJson("logout","{}",a.auth).andExpect(status().isOk());
        assertThrows(org.springframework.security.oauth2.jwt.JwtException.class,
            ()->restarted.decoder(restarted.signingKey(env),db).decode(token));
    }

    @Test void httpsHeadersAndRateLimitContract()throws Exception{
        api.perform(get("/health").secure(true)).andExpect(header().exists("Strict-Transport-Security"));
        for(String action:List.of("register","login")){
            String email="limited-"+action+"@example.test";
            for(int i=0;i<6;i++)counters.check(action,"fixture",email);
            postJson("auth/"+action,credentials(email,password),null)
                .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.code").value("RATE_LIMITED"));
        }
    }

    @Test void personalRecoveryRequestsCannotTargetAnotherIdentity()throws Exception{
        var owner=user("code-owner@example.test");
        var other=user("different@example.test");
        var original=code(owner,"VERIFY");
        postJson("me/verification",body("account",owner.id),other.auth).andExpect(status().isAccepted());
        assertEquals(original,code(owner,"VERIFY"));
        postJson("auth/forgot-password",body("email",owner.email,"account",other.id),null)
            .andExpect(status().isBadRequest());
        postJson("auth/forgot-password",body("email",owner.email),null).andExpect(status().isAccepted());
        var reset=code(owner,"RESET");
        postJson("auth/reset-password",body("code",reset,"password",next,"account",other.id),null)
            .andExpect(status().isBadRequest());
        me(other.auth).andExpect(status().isOk());
    }

    @Test void recoveryCodesAreSingleUseAndBoundToAccount()throws Exception{
        var a=user("recover@example.test");var b=user("independent@example.test");
        String old=code(a,"VERIFY");
        postJson("me/verification","{}",a.auth).andExpect(status().isAccepted());
        postJson("me/verify",body("code",old),a.auth).andExpect(status().isBadRequest());
        String valid=body("code",code(a,"VERIFY"));
        postJson("me/verify",valid,b.auth).andExpect(status().isBadRequest());
        postJson("me/verify",valid,a.auth).andExpect(status().isOk());
        postJson("me/verify",valid,a.auth).andExpect(status().isBadRequest());
        me(a.auth).andExpect(jsonPath("$.verified").value(true));
        me(b.auth).andExpect(jsonPath("$.verified").value(false));
        postJson("me/verification","{}",null).andExpect(status().isUnauthorized());
        postJson("me/verification","{}",b.auth).andExpect(status().isAccepted());
        postJson("auth/forgot-password",body("email","unregistered@example.test"),null).andExpect(status().isAccepted());
        postJson("auth/forgot-password",body("email",a.email),null).andExpect(status().isAccepted());
        String reset=body("code",code(a,"RESET"),"password",next);
        String invalid=body("code",code(b,"VERIFY"),"password",next);
        postJson("auth/reset-password",invalid,null).andExpect(status().isBadRequest());
        postJson("auth/reset-password",reset,null).andExpect(status().isOk());
        postJson("auth/reset-password",reset,null).andExpect(status().isBadRequest());
        me(a.auth).andExpect(status().isUnauthorized());
        refresh(a.cookie,a.sid).andExpect(status().isUnauthorized());
        postJson("auth/login",credentials(a.email,next),null).andExpect(status().isOk());
        me(b.auth).andExpect(status().isOk());
        postJson("auth/forgot-password",body("email",b.email),null).andExpect(status().isAccepted());
        String expired=body("code",code(b,"RESET"),"password",next);
        db.update("update account_tokens set expires_at=? where account=?",Timestamp.from(Instant.now().minusSeconds(10)),b.id);
        postJson("auth/reset-password",expired,null).andExpect(status().isBadRequest());
    }

    @Test void changePasswordInvalidatesOnlyOwnSessions()throws Exception{
        var a=user("change@example.test");var b=user("unchanged@example.test");
        postJson("me/password",body("currentPassword",next,"password",next),a.auth).andExpect(status().isForbidden());
        postJson("me/password",body("currentPassword",password,"password",next,"account",b.id),a.auth).andExpect(status().isBadRequest());
        postJson("me/password",body("currentPassword",password,"password",next),a.auth).andExpect(status().isOk());
        refresh(a.cookie,a.sid).andExpect(status().isUnauthorized());
        me(a.auth).andExpect(status().isUnauthorized());
        me(b.auth).andExpect(status().isOk());
        postJson("auth/login",credentials(a.email,next),null).andExpect(status().isOk());
    }
    ResultActions deleteAccount(Person p,String data)throws Exception{
        return api.perform(delete("/api/me").header("Authorization",p.auth).contentType(MediaType.APPLICATION_JSON).content(data));
    }
    @Test void inviteBeforeRegistrationTransferAndDelete()throws Exception{
        var a=user("owner@example.test");
        postJson("family",body("name","Home"),a.auth).andExpect(status().isOk());
        String email="later@example.test";
        var first=postJson("family/invite",body("name",email),a.auth).andExpect(status().isOk()).andReturn();
        var b=user(email);
        postJson("family/invite",body("name",email),a.auth).andExpect(status().isOk())
            .andExpect(content().string(first.getResponse().getContentAsString()));
        var family=db.queryForObject("select id from families where creator=?",UUID.class,a.id);
        postJson("family/accept?id="+family,"{}",b.auth).andExpect(status().isForbidden());
        verify(b);
        postJson("family/accept?id="+family,"{}",b.auth).andExpect(status().isOk());
        deleteAccount(a,body("currentPassword",password,"confirmation","DELETE","account",b.id)).andExpect(status().isBadRequest());
        deleteAccount(a,body("currentPassword",next,"confirmation","DELETE")).andExpect(status().isForbidden());
        deleteAccount(a,body("currentPassword",password,"confirmation","DELETE")).andExpect(status().isOk());
        me(a.auth).andExpect(status().isUnauthorized());
        me(b.auth).andExpect(status().isOk());
        assertEquals(b.id,db.queryForObject("select creator from families where id=?",UUID.class,family));
        assertEquals(0,db.queryForObject("select count(*) from refresh_tokens where account=?",Integer.class,a.id));
        assertTrue(db.queryForObject("select count(*) from audit_events where event_type='ACCOUNT_DELETED'",Integer.class)>0);
        deleteAccount(b,body("currentPassword",password,"confirmation","DELETE")).andExpect(status().isOk());
        assertEquals(0,db.queryForObject("select count(*) from families where id=?",Integer.class,family));
    }

    @Test void scheduledCleanupOnlyDeletesExpiredDemos()throws Exception{
        var a=user("permanent@example.test");
        String mail="sample-12345678-abc@example.test";
        postJson("auth/register",body("email",mail,"password",password,"demo",true),null).andExpect(status().isCreated());
        var demo=db.queryForObject("select id from accounts where email=?",UUID.class,mail);
        db.update("insert into items (id,owner_id,kind,payload) values(?,?,'page','{}')",UUID.randomUUID(),demo);
        lifecycle.cleanup();
        assertEquals(1,db.queryForObject("select count(*) from accounts where id=?",Integer.class,demo));
        db.update("update accounts set created_at=? where id in (?,?)",Timestamp.from(Instant.now().minusSeconds(90000)),a.id,demo);
        lifecycle.cleanup();
        assertEquals(0,db.queryForObject("select count(*) from accounts where id=?",Integer.class,demo));
        assertEquals(0,db.queryForObject("select count(*) from items where owner_id=?",Integer.class,demo));
        me(a.auth).andExpect(status().isOk());
    }

    @Test void errorsAndLimits()throws Exception{
        postJson("auth/register",credentials("invalid","short"),null).andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED")).andExpect(jsonPath("$.errors.email").exists());
        var a=user("unique@example.test");
        postJson("auth/register",credentials(a.email,password),null).andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("DUPLICATE_EMAIL"));
        postJson("auth/login",credentials(a.email,next),null).andExpect(status().isUnauthorized());
        assertTrue(db.queryForObject("select count(*) from audit_events where actor=? and event_type='LOGIN_FAILED'",Integer.class,a.id)>0);
        var limits=new AuthLimits();
        for(int i=0;i<6;i++)limits.check("register","ip"+i,"same");
        assertEquals(429,assertThrows(Problems.Failure.class,()->limits.check("register","ip7","same")).status);
        for(int i=0;i<40;i++)limits.check("login","one","user"+i);
        assertTrue(assertThrows(Problems.Failure.class,()->limits.check("login","one","extra")).retry>0);
    }
}
