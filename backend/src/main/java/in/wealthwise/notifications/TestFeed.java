package in.wealthwise.notifications;
import in.wealthwise.common.JobLock;
import java.time.*;
import java.util.*;
import java.sql.Timestamp;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
@Service @Transactional
public class TestFeed {
 final FeedRepository repo;final BankProvider provider;final JobLock jobs;
 public TestFeed(FeedRepository repo,SyntheticBankProvider provider,JobLock jobs){this.repo=repo;this.provider=provider;this.jobs=jobs;}
 public void consent(UUID owner,boolean enabled){repo.consent(owner,enabled);}
 public List<Map<String,Object>> status(UUID owner){
   var result=new ArrayList<Map<String,Object>>();for(var r:repo.status(owner)){var row=new LinkedHashMap<>(r);Object sync=r.get("last_sync");Instant last=sync instanceof Timestamp t?t.toInstant():sync instanceof OffsetDateTime t?t.toInstant():null;row.put("stale",Boolean.TRUE.equals(r.get("enabled"))&&(last==null||last.isBefore(Instant.now().minusSeconds(60))));result.add(row);}return result;
 }
 public int sync(UUID owner){repo.lockOwner(owner);var started=repo.started(owner);if(started.isEmpty())return 0;int inserted=0;for(var e:provider.events(owner,started.getFirst(),Instant.now()))if(!repo.exists(owner,e)){repo.insert(owner,e);inserted++;}repo.synced(owner,inserted>0);return inserted;}
 @Scheduled(fixedDelay=10000,initialDelay=15000) public void scheduled(){if(!jobs.acquire("synthetic-feed"))return;for(UUID owner:repo.activeOwners())sync(owner);}
}

