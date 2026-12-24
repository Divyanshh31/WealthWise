package in.wealthwise;

import in.wealthwise.common.JobLock;
import in.wealthwise.notifications.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import java.nio.file.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:phase4;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","spring.datasource.password=test","ww.mail-dir=target/phase4-test-mail","ww.notifications.delivery=mailbox"})
@AutoConfigureMockMvc
class Phase4Test {
 @Autowired MockMvc api;@Autowired ObjectMapper json;@Autowired JdbcTemplate db;@Autowired JwtEncoder encoder;
 @Autowired NotificationService notifications;@Autowired NotificationTemplates templates;@Autowired TestFeed feeds;@Autowired JobLock jobs;@Autowired PlatformTransactionManager tx;
 record Person(UUID id,String auth,String email){}
 Person person(){
  UUID id=UUID.randomUUID(),sess=UUID.randomUUID();Instant now=Instant.now();String email=id+"@example.test";
  db.update("insert into accounts(id,email,password_hash,verified_at) values(?,?,?,current_timestamp)",id,email,"fixture");
  db.update("insert into auth_sessions(id,account,expires_at) values(?,?,?)",sess,id,Timestamp.from(now.plusSeconds(600)));
  var claim=JwtClaimsSet.builder().issuer("wealthwise-local").subject(id.toString()).id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(600)).claim("sid",sess.toString()).build();
  return new Person(id,"Bearer "+encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claim)).getTokenValue(),email);
 }
 @Test void pdfUnicodeAndFamilyIsolation()throws Exception{
  var owner=person();var member=person();UUID f=UUID.randomUUID();db.update("update accounts set language='hi-IN' where id=?",owner.id);
  db.update("insert into families values(?,?,?)",f,"Fixture family",owner.id);db.update("insert into members(account,family,accepted,role) values(?,?,true,'OWNER'),(?,?,true,'MEMBER')",owner.id,f,member.id,f);
  db.update("insert into ledger(id,owner_id,family,description,amount,currency,kind,booked_on,category) values(?,?,?,?,?,'INR','EXPENSE',?,'Food')",UUID.randomUUID(),owner.id,f,"Shared भोजन",125,LocalDate.parse("2026-12-24"));
  db.update("insert into ledger(id,owner_id,description,amount,currency,kind,booked_on,category) values(?,?,?,?,'INR','EXPENSE',?,'Food')",UUID.randomUUID(),owner.id,"PRIVATE_SENTINEL",999,LocalDate.parse("2026-12-24"));
  var scenario=Map.ofEntries(Map.entry("income",10000),Map.entry("expenses",5000),Map.entry("loan",10000),Map.entry("rate",8),Map.entry("months",12),Map.entry("loss",0),Map.entry("lossMonths",0),Map.entry("growth",0),Map.entry("extra",0),Map.entry("late",0),Map.entry("debts",List.of()));
  api.perform(post("/api/v1/scenarios").param("scope","family").header("Authorization",owner.auth).contentType("application/json").content(json.writeValueAsString(Map.of("name","Synthetic saved scenario","scenario",scenario)))).andExpect(status().isCreated());
  byte[] pdf=api.perform(get("/api/report.pdf").param("shared","true").param("month","2026-12").header("Authorization",owner.auth)).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
  try(var d=Loader.loadPDF(pdf)){String text=new PDFTextStripper().getText(d);
    assertTrue(text.contains("₹"),text);assertTrue(text.contains("आय"),text);assertTrue(text.contains("Shared"),text);
    assertTrue(text.contains("Synthetic saved scenario"),text);assertFalse(text.contains("PRIVATE_SENTINEL"),text);assertTrue(d.getNumberOfPages()>0);}
  Files.write(Path.of("target","phase4-report.pdf"),pdf);
  var outsider=person();api.perform(get("/api/report.pdf").param("shared","true").param("month","2026-12").header("Authorization",outsider.auth)).andExpect(status().isForbidden());
 }
 @Test void localizedTemplatesAndIdempotentNotifications()throws Exception{
  var owner=person();var other=person();db.update("update accounts set language='hi-IN' where id=?",owner.id);
  LocalDate now=LocalDate.now(ZoneId.of("UTC"));YearMonth month=YearMonth.from(now);
  db.update("insert into goals(id,owner_id,name,amount,saved,extra) values(?,?,?,1000,200,100)",UUID.randomUUID(),owner.id,"Goal fixture");
  db.update("insert into loans(id,owner_id,name,amount,rate,months,due_date) values(?,?,?,1000,8,12,?)",UUID.randomUUID(),owner.id,"Loan fixture",now.plusDays(2));
  db.update("insert into budgets(id,owner_id,name,amount,threshold,budget_month) values(?,?,'Food',100,80,?)",UUID.randomUUID(),owner.id,month.atDay(1));
  db.update("insert into ledger(id,owner_id,description,amount,currency,kind,booked_on,category) values(?,?,?,?,'INR','EXPENSE',?,'Food')",UUID.randomUUID(),owner.id,"Synthetic food",90,now);
  api.perform(put("/api/v1/notifications/preferences").header("Authorization",owner.auth).contentType("application/json").content("{\"due\":true,\"budget\":true,\"goal\":true,\"sendTime\":\"00:00\",\"timezone\":\"UTC\"}")).andExpect(status().isOk());
  notifications.run();notifications.run();
  assertEquals(3,db.queryForObject("select count(*) from notification_outbox where account=? and status='SENT' and attempts=1 and recipient=?",Integer.class,owner.id,owner.email));
  assertEquals(3,db.queryForObject("select count(*) from notifications where account=?",Integer.class,owner.id));
  var id=db.queryForList("select id from notifications where account=?",UUID.class,owner.id).getFirst();
  api.perform(patch("/api/v1/notifications/"+id+"/read").header("Authorization",other.auth)).andExpect(status().isNotFound());
  api.perform(patch("/api/v1/notifications/"+id+"/read").header("Authorization",owner.auth)).andExpect(status().isOk());
  api.perform(get("/api/v1/notifications").header("Authorization",other.auth)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
  for(String locale:List.of("hi-IN","mr-IN","bn-IN","ta-IN","te-IN")){
    var msg=templates.render(locale,"DUE",List.of("<fixture>"),"http://127.0.0.1/unsubscribe");
    assertFalse(msg.subject().contains("Upcoming payments"));assertTrue(msg.text().contains("<fixture>"));assertTrue(msg.html().contains("&lt;fixture&gt;"));assertTrue(msg.html().contains("unsubscribe"));
  }
  String body=db.queryForObject("select body_text from notification_outbox where account=? and type='DUE'",String.class,owner.id);
  var m=java.util.regex.Pattern.compile("token=([A-Za-z0-9_-]{43})").matcher(body);assertTrue(m.find());
  api.perform(get("/api/v1/notifications/unsubscribe").param("token",m.group(1))).andExpect(status().isOk());assertTrue(notifications.preferences(owner.id).due());
  api.perform(post("/api/v1/notifications/unsubscribe").param("token",m.group(1))).andExpect(status().isOk());assertFalse(notifications.preferences(owner.id).due());
  api.perform(post("/api/v1/notifications/unsubscribe").param("token",m.group(1))).andExpect(status().isBadRequest());
 }
 @Test void scheduledFeedRunsIndependentlyAndStopsAfterRevocation(){
  var owner=person();feeds.consent(owner.id,true);db.update("update test_feeds set connected_at=? where account=?",Timestamp.from(Instant.now().minusSeconds(30)),owner.id);
  feeds.scheduled();feeds.scheduled();
  assertEquals(3,db.queryForObject("select count(*) from ledger where owner_id=? and bank_external_id is not null",Integer.class,owner.id));
  assertEquals(1,db.queryForObject("select count(*) from bank_consents where account=? and revoked_at is null",Integer.class,owner.id));
  assertNotNull(feeds.status(owner.id).getFirst().get("last_sync"));feeds.consent(owner.id,false);feeds.scheduled();
  assertEquals(3,db.queryForObject("select count(*) from ledger where owner_id=?",Integer.class,owner.id));
  assertEquals(1,db.queryForObject("select count(*) from bank_consents where account=? and revoked_at is not null",Integer.class,owner.id));
 }
 @Test void schedulerLockSerializesJobTransactions()throws Exception{
  var thread=Executors.newSingleThreadExecutor();var held=new CountDownLatch(1);var release=new CountDownLatch(1);
  try{var first=thread.submit(()->new TransactionTemplate(tx).execute(s->{assertTrue(jobs.acquire("synthetic-feed"));held.countDown();try{release.await(5,TimeUnit.SECONDS);}catch(InterruptedException e){throw new RuntimeException(e);}return true;}));
   assertTrue(held.await(5,TimeUnit.SECONDS));Boolean second=new TransactionTemplate(tx).execute(s->jobs.acquire("synthetic-feed"));assertFalse(second);release.countDown();assertTrue(first.get(5,TimeUnit.SECONDS));
  }finally{release.countDown();thread.shutdownNow();}
 }
 @Autowired NotificationRepository outbox;
 @Test void retryBackoffAndFailureLimit(){
  var user=person();UUID id=UUID.randomUUID();outbox.enqueue(id,user.id,"REVIEW",LocalDate.now(),user.email,"Synthetic fixture","text","<p>fixture</p>");
  outbox.failed(new NotificationRepository.Outbox(id,user.id,"REVIEW",user.email,"Synthetic fixture","text","<p>fixture</p>",0));
  assertEquals(1,db.queryForObject("select attempts from notification_outbox where id=?",Integer.class,id));
  assertEquals("PENDING",db.queryForObject("select status from notification_outbox where id=?",String.class,id));
  assertTrue(db.queryForObject("select next_attempt>current_timestamp from notification_outbox where id=?",Boolean.class,id));
  outbox.failed(new NotificationRepository.Outbox(id,user.id,"REVIEW",user.email,"Synthetic fixture","text","<p>fixture</p>",5));
  assertEquals("FAILED",db.queryForObject("select status from notification_outbox where id=?",String.class,id));
 }

}