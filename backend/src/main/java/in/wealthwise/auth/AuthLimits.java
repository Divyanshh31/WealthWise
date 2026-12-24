package in.wealthwise.auth;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class AuthLimits {
    private final Map<String,Integer> counters=new HashMap<>();
    private long window=-1;

    // Fixed one-minute buckets, bounded even under a stream of new addresses.
    public synchronized void check(String action,String ip,String identity){
        long now=System.currentTimeMillis()/1000;
        if(now/60!=window){counters.clear();window=now/60;}
        int wait=(int)(60-now%60);
        if(counters.size()>=20000)throw new Problems.Failure(429,"RATE_LIMITED",wait);
        count(action+":address:"+ip,40,wait);
        count(action+":identity:"+identity,6,wait);
    }
    private void count(String key,int max,int wait){
        if(counters.merge(key,1,Integer::sum)>max)
            throw new Problems.Failure(429,"RATE_LIMITED",wait);
    }
}
