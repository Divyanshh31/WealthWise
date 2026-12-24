package in.wealthwise.notifications;
import java.time.*;
import java.util.*;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional
public class TestFeed {
    final FeedRepository repo;
    TestFeed(FeedRepository repo){this.repo=repo;}
    void consent(UUID id,boolean enabled){repo.consent(id,enabled);}
    List<Map<String,Object>> status(UUID id){return repo.status(id);}
    int sync(UUID id){
        var started=repo.started(id);if(started.isEmpty())return 0;
        long elapsed=Math.max(0,Duration.between(started.getFirst(),Instant.now()).toSeconds());int inserted=0;
        for(int i=0;i<3&&i*10<=elapsed;i++){
            UUID key=UUID.nameUUIDFromBytes((id.toString()+started.getFirst()+i).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            if(repo.exists(id,key))continue;
            repo.insert(key,id,List.of("TEST • Metro","TEST • Grocery","TEST • Phone").get(i),BigDecimal.valueOf(List.of(55,345,199).get(i)),LocalDate.now(ZoneId.of("Asia/Kolkata")),List.of("Transport","Food","Bills").get(i));inserted++;
        }
        if(inserted>0)repo.synced(id);return inserted;
    }
}

