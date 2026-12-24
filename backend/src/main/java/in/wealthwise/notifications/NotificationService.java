package in.wealthwise.notifications;
import in.wealthwise.common.*;
import in.wealthwise.finance.*;
import in.wealthwise.finance.CurrencyService.Money;
import java.util.*;
import java.time.*;
import java.security.*;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class NotificationService {
 final NotificationRepository repo;final JobLock jobs;final CalculationsService calculations;final NotificationTemplates templates;final NotificationDelivery delivery;
 final SecureRandom random=new SecureRandom();
 public NotificationService(NotificationRepository repo,JobLock jobs,CalculationsService calculations,NotificationTemplates templates,NotificationDelivery delivery){this.repo=repo;this.jobs=jobs;this.calculations=calculations;this.templates=templates;this.delivery=delivery;}
 public NotificationRepository.Preferences preferences(UUID owner){return repo.preferences(owner);}
 public void preferences(UUID owner,NotificationRepository.Preferences p){try{ZoneId.of(p.timezone());}catch(Exception e){throw new Problems.Failure(400,"INVALID_TIMEZONE");}repo.preferences(owner,p);}
 public List<Map<String,Object>> inbox(UUID owner){return repo.inbox(owner);}
 public void markRead(UUID owner,UUID id){if(!repo.markRead(owner,id))throw new Problems.Failure(404,"NOT_FOUND");}
 String digest(String raw){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.US_ASCII)));}catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}}
 private String token(UUID account,String type){byte[] b=new byte[32];random.nextBytes(b);String raw=Base64.getUrlEncoder().withoutPadding().encodeToString(b);repo.token(account,type,digest(raw));return raw;}
 public void unsubscribe(String raw){
   if(raw==null||!raw.matches("[A-Za-z0-9_-]{43}"))throw new Problems.Failure(400,"INVALID_UNSUBSCRIBE_TOKEN");
   var row=repo.consume(digest(raw)).orElseThrow(()->new Problems.Failure(400,"INVALID_UNSUBSCRIBE_TOKEN"));UUID id=(UUID)row.get("account");String t=row.get("type").toString();var p=repo.preferences(id);
   if("REVIEW".equals(t)){repo.legacy(id,false);preferences(id,new NotificationRepository.Preferences(false,false,false,p.sendTime(),p.timezone()));}
   else preferences(id,new NotificationRepository.Preferences(p.due()&&!t.equals("DUE"),p.budget()&&!t.equals("BUDGET"),p.goal()&&!t.equals("GOAL"),p.sendTime(),p.timezone()));
 }
 private static String amount(Money m){return m.amount()==null?"Missing exchange rate":m.displayCurrency()+" "+m.amount().toPlainString();}
 private void enqueue(NotificationRepository.Recipient user,String type,LocalDate day,List<String> details){
   if(details.isEmpty())return;repo.lockOwner(user.id());if(repo.exists(user.id(),type,day))return;
   String link="http://127.0.0.1:8080/api/v1/notifications/unsubscribe?token="+token(user.id(),type);var msg=templates.render(user.language(),type,details,link);
   repo.enqueue(UUID.randomUUID(),user.id(),type,day,user.email(),msg.subject(),msg.text(),msg.html());
 }
 public Map<String,Object> legacyStatus(UUID owner){return Map.of("configured",delivery.mailpit(),"preference",repo.legacyPrefs(owner),"inbox",repo.legacyInbox(owner));}
 public void legacyEnable(UUID owner,boolean enabled){
   repo.legacy(owner,enabled);var p=repo.preferences(owner);preferences(owner,new NotificationRepository.Preferences(enabled,enabled,enabled,p.sendTime(),p.timezone()));
   if(enabled)repo.recipient(owner).ifPresent(user->{LocalDate day=LocalDate.now(ZoneId.of(user.preferences().timezone()));var d=calculations.dashboard(owner,false,YearMonth.from(day),3,null);
    String[] words=switch(user.language()){case "hi-IN"->new String[]{"आय","खर्च","आगामी भुगतान","बजट चेतावनी"};case "mr-IN"->new String[]{"उत्पन्न","खर्च","आगामी देयके","बजेट सूचना"};case "bn-IN"->new String[]{"আয়","ব্যয়","আসন্ন পেমেন্ট","বাজেট সতর্কতা"};case "ta-IN"->new String[]{"வருமானம்","செலவு","வரவிருக்கும் தவணைகள்","பட்ஜெட் எச்சரிக்கை"};case "te-IN"->new String[]{"ఆదాయం","ఖర్చు","రాబోయే చెల్లింపులు","బడ్జెట్ హెచ్చరిక"};default->new String[]{"Income","Expenses","Upcoming payments","Budget alerts"};};
    enqueue(user,"REVIEW",day,List.of(words[0]+": "+amount(d.selected().income()),words[1]+": "+amount(d.selected().expenses()),words[2]+": "+d.upcomingDues().size(),words[3]+": "+d.budgetAlerts().size()));process(owner);
   });
 }
 @Scheduled(fixedDelay=60000,initialDelay=60000) public void run(){
   if(!jobs.acquire("notification-delivery"))return;
   for(var user:repo.recipients()){
    var p=user.preferences();var now=ZonedDateTime.now(ZoneId.of(p.timezone()));if(now.toLocalTime().isBefore(p.sendTime()))continue;LocalDate day=now.toLocalDate();var d=calculations.dashboard(user.id(),false,YearMonth.from(day),3,null);
    if(p.due())enqueue(user,"DUE",day,d.debts().stream().filter(x->!x.date().isBefore(day)&&!x.date().isAfter(day.plusDays(7))).map(x->x.name()+": "+amount(x.payment())+" · "+x.date()).toList());
    if(p.budget())enqueue(user,"BUDGET",day,d.budgetAlerts().stream().map(x->x.name()+": "+amount(x.spent())+" / "+amount(x.limit())).toList());
    if(p.goal())enqueue(user,"GOAL",day,d.goals().stream().map(x->x.name()+": "+amount(x.saved())+" / "+amount(x.amount())).toList());
   }process(null);
 }
 private void process(UUID owner){
   for(var out:repo.pending(owner)){
    var user=repo.recipient(out.account());if(user.isEmpty()||!user.get().email().equals(out.recipient())){repo.cancel(out);continue;}var p=user.get().preferences();
    if(switch(out.type()){case "DUE"->!p.due();case "BUDGET"->!p.budget();case "GOAL"->!p.goal();default->!(p.due()||p.budget()||p.goal());}){repo.cancel(out);continue;}
    try{delivery.send(out);repo.sent(out);}catch(Exception unavailable){repo.failed(out);}
   }
 }
}

