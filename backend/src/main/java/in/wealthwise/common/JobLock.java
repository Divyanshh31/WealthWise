package in.wealthwise.common;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.dao.PessimisticLockingFailureException;
@Component
public class JobLock {
    private final JdbcTemplate db;
    public JobLock(JdbcTemplate db){this.db=db;}
    /** Must be called inside the job's transaction. PostgreSQL releases the advisory lock at commit/rollback. */
    public boolean acquire(String name){
        if(!TransactionSynchronizationManager.isActualTransactionActive())throw new IllegalStateException("Job lock needs a transaction");
        boolean pg=Boolean.TRUE.equals(db.execute((ConnectionCallback<Boolean>)c->c.getMetaData().getDatabaseProductName().equals("PostgreSQL")));
        if(pg)return Boolean.TRUE.equals(db.queryForObject("select pg_try_advisory_xact_lock(?,?)",Boolean.class,1945220,name.hashCode()));
        try{return !db.queryForList("select name from scheduler_locks where name=? for update nowait",String.class,name).isEmpty();}
        catch(PessimisticLockingFailureException|org.springframework.dao.QueryTimeoutException locked){return false;}
    }
}

