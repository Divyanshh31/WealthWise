package in.wealthwise.auth;

import in.wealthwise.common.*;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import java.nio.file.*;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;

@Service @Transactional
public class Lifecycle {
    private final LifecycleRepository repo;
    private final BCryptPasswordEncoder passwords;
    private final Sessions sessions;
    private final Audit audit;
    private final Path mailbox;private final JobLock jobs;
    Lifecycle(LifecycleRepository repo,BCryptPasswordEncoder passwords,Sessions sessions,Audit audit,JobLock jobs,@Value("${ww.mail-dir:synthetic-mail}") String folder){
        this.repo=repo;this.passwords=passwords;this.sessions=sessions;this.audit=audit;this.jobs=jobs;mailbox=Path.of(folder).toAbsolutePath();
    }
    void register(String email,String password,boolean demo){UUID id=UUID.randomUUID();repo.register(id,email,passwords.encode(password),demo);if(!demo)send(id,email,"VERIFY");}
    void resend(UUID me){var rows=repo.unverified(me);if(!rows.isEmpty())send(me,rows.getFirst(),"VERIFY");}
    void forgot(String email){var rows=repo.resettable(email);if(!rows.isEmpty())send(rows.getFirst(),email,"RESET");}
    private void send(UUID id,String email,String purpose){
        String code=Sessions.secret();UUID message=UUID.randomUUID();Instant deadline=Instant.now().plusSeconds(1800);
        repo.expireTokens(id,purpose);repo.token(message,id,purpose,Sessions.hash(code),Timestamp.from(deadline));
        try{Files.createDirectories(mailbox);Files.writeString(mailbox.resolve(message+".txt"),"To: "+email+"\nPurpose: "+purpose+"\nExpires: "+deadline+"\nCode: "+code+"\n",StandardOpenOption.CREATE_NEW);}
        catch(IOException e){throw new Problems.Failure(503,"TEST_MAIL_UNAVAILABLE");}
    }
    private UUID consume(UUID expected,String code,String purpose){
        var hash=Sessions.hash(code);var rows=repo.lockTokenOwner(hash,purpose);
        if(rows.isEmpty()||(expected!=null&&!expected.equals(rows.getFirst())))throw new Problems.Failure(400,"INVALID_OR_EXPIRED_CODE");
        UUID account=rows.getFirst();if(!repo.consume(account,hash,purpose))throw new Problems.Failure(400,"INVALID_OR_EXPIRED_CODE");return account;
    }
    void verify(UUID me,String code){consume(me,code,"VERIFY");repo.verify(me);audit.log(me,"EMAIL_VERIFIED",null);}
    void reset(String code,String password){UUID id=consume(null,code,"RESET");replacePassword(id,password);audit.log(id,"PASSWORD_RESET",null);}
    void change(UUID me,String old,String password){confirm(me,old);replacePassword(me,password);audit.log(me,"PASSWORD_CHANGED",null);}
    private void confirm(UUID me,String password){var hashes=repo.password(me);if(hashes.isEmpty()||!passwords.matches(password,hashes.getFirst()))throw new Problems.Failure(403,"PASSWORD_MISMATCH");}
    private void replacePassword(UUID me,String password){repo.password(me,passwords.encode(password));sessions.endAll(me);}
    void remove(UUID me,String password){confirm(me,password);erase(me,false);}
    private void erase(UUID me,boolean demo){
        var families=repo.families(me);repo.removeMembership(me);
        for(UUID family:families){
            var successors=repo.successors(family);
            if(!successors.isEmpty()){UUID owner=successors.getFirst();repo.transfer(family,owner);audit.log(owner,"OWNERSHIP_TRANSFER",family);}
            else repo.dissolve(family);
        }
        var notices=repo.notificationIds(me);var files=repo.eraseRecords(me);audit.log(me,demo?"DEMO_DELETED":"ACCOUNT_DELETED",null);repo.deleteAccount(me);files.forEach(this::discard);for(UUID notice:notices)try{Files.deleteIfExists(mailbox.resolve(notice+".notice.txt"));}catch(IOException e){throw new Problems.Failure(503,"TEST_MAIL_UNAVAILABLE");}
    }
    private void discard(UUID id){try{Files.deleteIfExists(mailbox.resolve(id+".txt"));}catch(IOException e){throw new Problems.Failure(503,"TEST_MAIL_UNAVAILABLE");}}
    @Scheduled(fixedDelay=300000,initialDelay=30000)
    public void cleanup(){
        if(!jobs.acquire("identity-cleanup"))return;
        var cutoff=Timestamp.from(Instant.now().minus(Duration.ofHours(24)));
        for(UUID me:repo.expiredDemos(cutoff))erase(me,true);
        repo.expiredSessions();
        for(UUID id:repo.expiredTokens()){discard(id);repo.deleteToken(id);}
    }
}

