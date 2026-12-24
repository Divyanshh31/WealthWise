package in.wealthwise.ledger;
import java.time.YearMonth;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class LedgerRepository {
    private JdbcTemplate db;
    public LedgerRepository(JdbcTemplate db){this.db=db;}
    public List<Map<String,Object>> summary(UUID owner,YearMonth month){
        return db.queryForList("""
            select currency, sum(case when kind='INCOME' then amount else 0 end) as income,
                sum(case when kind='EXPENSE' then amount else 0 end) as expenses,
                sum(case when kind='INCOME' then amount else -amount end) as net
            from ledger where owner_id=? and family is null and booked_on>=? and booked_on<?
            group by currency order by currency
            """, owner,month.atDay(1),month.plusMonths(1).atDay(1));
    }
}

