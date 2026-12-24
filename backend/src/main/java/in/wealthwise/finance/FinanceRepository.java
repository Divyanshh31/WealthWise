package in.wealthwise.finance;
import static in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.common.ScopeAccess.Scope;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.*;
import java.sql.*;
import java.time.Instant;

@Repository
public class FinanceRepository {
    private final JdbcTemplate db;
    public FinanceRepository(JdbcTemplate db){this.db=db;}
    private Row map(Entity e,ResultSet r)throws SQLException{
        return new Row(r.getObject("id",UUID.class),r.getObject("owner_id",UUID.class),r.getObject("family",UUID.class),r.getTimestamp("created_at").toInstant(),r.getTimestamp("updated_at").toInstant(),r.getLong("version"),e.read(r));
    }
    public List<Row> list(Entity e,Scope scope){return db.query("select * from "+e.table+" where "+scope.filter()+" order by created_at desc,id",(r,i)->map(e,r),scope.args());}
    public Optional<Row> get(Entity e,Scope scope,UUID id){return db.query("select * from "+e.table+" where "+scope.filter()+" and id=?",(r,i)->map(e,r),scope.args(id)).stream().findFirst();}
    public Optional<Row> owned(Entity e,UUID owner,UUID id){
        return db.query("select * from "+e.table+" where owner_id=? and id=? and (family is null or family in (select family from members where account=? and accepted=true))",(r,i)->map(e,r),owner,id,owner).stream().findFirst();
    }
    public void insert(Entity e,Scope scope,UUID id,Payload body){
        Object[] values=body.values();var args=new ArrayList<Object>(Arrays.asList(id,scope.owner(),scope.family()));args.addAll(Arrays.asList(values));
        db.update("insert into "+e.table+"(id,owner_id,family,"+e.columns+") values("+String.join(",",Collections.nCopies(args.size(),"?"))+")",args.toArray());
    }
    public int update(Entity e,Scope scope,UUID id,long version,Payload body){
        var args=new ArrayList<Object>(Arrays.asList(body.values())); args.addAll(Arrays.asList(scope.args(scope.owner(),id,version)));
        String set=String.join(",",Arrays.stream(e.columns.split(",")).map(c->c+"=?").toList());
        return db.update("update "+e.table+" set "+set+",version=version+1,updated_at=current_timestamp where "+scope.filter()+" and owner_id=? and id=? and version=?",args.toArray());
    }
    public int delete(Entity e,Scope scope,UUID id){
        return db.update("delete from "+e.table+" where "+scope.filter()+" and owner_id=? and id=?",scope.args(scope.owner(),id));
    }
    private static Object[] prepend(Object first,Object[] rest){var a=new ArrayList<Object>();a.add(first);a.addAll(Arrays.asList(rest));return a.toArray();}
    public int share(Entity e,Scope from,UUID id,UUID family,long version){
        return db.update("update "+e.table+" set family=?,version=version+1,updated_at=current_timestamp where "+from.filter()+" and owner_id=? and id=? and version=?",prepend(family,from.args(from.owner(),id,version)));
    }
    public boolean duplicate(Scope s,Transaction t){
        return db.queryForObject("select count(*) from ledger where "+s.filter()+" and owner_id=? and booked_on=? and amount=? and description=? and currency=? and kind=?",Integer.class,s.args(s.owner(),t.date(),t.amount(),t.description().strip(),t.currency().name(),t.kind().name()))>0;
    }
    public boolean goalHasOtherContributions(UUID goal,Scope s){
        return db.queryForObject("select count(*) from goal_contributions where goal_id=? and "+s.filter()+" and owner_id<>?",Integer.class,prepend(goal,s.args(s.owner())))>0;
    }
    public void moveContributions(UUID goal,Scope s,UUID family){
        db.update("update goal_contributions set family=?,version=version+1,updated_at=current_timestamp where goal_id=? and "+s.filter()+" and owner_id=?",prepend(family,prepend(goal,s.args(s.owner()))));
    }
    public TransactionQueries.Page search(Scope scope,TransactionQueries.Query q){
        var where=new StringBuilder(scope.filter());var args=new ArrayList<Object>(Arrays.asList(scope.args()));
        if(q.from()!=null){where.append(" and booked_on>=?");args.add(q.from());}
        if(q.to()!=null){where.append(" and booked_on<=?");args.add(q.to());}
        if(q.category()!=null){where.append(" and category=?");args.add(q.category().name());}
        if(q.kind()!=null){where.append(" and kind=?");args.add(q.kind().name());}
        if(q.currency()!=null){where.append(" and currency=?");args.add(q.currency().name());}
        if(q.q()!=null&&!q.q().isBlank()){where.append(" and description ilike ? escape '!'");args.add("%"+q.q().replace("!","!!").replace("%","!%").replace("_","!_")+"%");}
        var cursor=TransactionQueries.cursor(q);String col=q.sort().column;String cmp=q.sort().asc?">":"<";
        if(cursor!=null){
            where.append(" and ("+col+cmp+"? or ("+col+"=? and id"+cmp+"?))");args.add(cursor.value());args.add(cursor.value());args.add(cursor.id());
        }
        String dir=q.sort().asc?" asc":" desc";args.add(q.size()+1);
        var rows=db.query("select * from ledger where "+where+" order by "+col+dir+",id"+dir+" limit ?",(r,i)->map(Entity.TRANSACTIONS,r),args.toArray());
        boolean more=rows.size()>q.size();var out=List.copyOf(rows.subList(0,Math.min(rows.size(),q.size())));
        return new TransactionQueries.Page(out,more?TransactionQueries.next(q,out.getLast()):null);
    }
    public List<Map<String,Object>> labels(Scope s){return db.queryForList("select description,category from transaction_labels where "+s.filter(),s.args());}
    public void label(Scope s,UUID id,Transaction tx){
        if(db.update("update transaction_labels set description=?,category=?,updated_at=current_timestamp,version=version+1 where transaction_id=? and owner_id=? and "+s.filter(),prepend(tx.description(),prepend(tx.category().name(),prepend(id,prepend(s.owner(),s.args())))))==0)
            db.update("insert into transaction_labels(transaction_id,owner_id,family,description,category) values(?,?,?,?,?)",id,s.owner(),s.family(),tx.description(),tx.category().name());
    }
    public void moveLabel(UUID id,Scope s,UUID family){
        db.update("update transaction_labels set family=?,version=version+1,updated_at=current_timestamp where transaction_id=? and owner_id=? and "+s.filter(),prepend(family,prepend(id,prepend(s.owner(),s.args()))));
    }

}