package db.migration;
import java.sql.*;
import java.util.*;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

public final class V8__reports_notifications_jobs extends BaseJavaMigration {
    public static void apply(Connection conn)throws Exception {
        try(var s=conn.createStatement()){
            s.execute("""
                create table saved_scenarios(id uuid primary key,owner_id uuid not null references accounts(id) on delete cascade,
                    family uuid references families(id) on delete cascade,name varchar(120) not null,input text not null,result text not null,
                    created_at timestamp with time zone not null default current_timestamp,updated_at timestamp with time zone not null default current_timestamp,version bigint not null default 0)
                """);
            s.execute("create index scenarios_scope on saved_scenarios(owner_id,family)");
            s.execute("""
                create table notification_preferences(account uuid primary key references accounts(id) on delete cascade,
                    due_enabled boolean not null default false,budget_enabled boolean not null default false,goal_enabled boolean not null default false,
                    send_time time not null default '09:00:00',timezone varchar(64) not null default 'Asia/Kolkata')
                """);
            s.execute("insert into notification_preferences(account,due_enabled,budget_enabled,goal_enabled) select account,enabled,enabled,enabled from reminders");
            s.execute("""
                create table notification_outbox(id uuid primary key,account uuid not null references accounts(id) on delete cascade,
                    type varchar(20) not null,event_date date not null,recipient varchar(254) not null,subject varchar(200) not null,
                    body_text text not null,body_html text not null,status varchar(12) not null check(status in ('PENDING','SENT','FAILED','CANCELLED')),
                    attempts integer not null default 0,next_attempt timestamp with time zone not null default current_timestamp,
                    created_at timestamp with time zone not null default current_timestamp,sent_at timestamp with time zone,
                    unique(account,type,event_date))
                """);
            s.execute("create index notification_due on notification_outbox(status,next_attempt)");
            s.execute("""
                create table notifications(id uuid primary key,account uuid not null references accounts(id) on delete cascade,
                    outbox_id uuid not null unique references notification_outbox(id) on delete cascade,type varchar(20) not null,subject varchar(200) not null,
                    body text not null,created_at timestamp with time zone not null default current_timestamp,read_at timestamp with time zone)
                """);
            s.execute("create index notifications_owner_date on notifications(account,created_at)");
            s.execute("""
                create table notification_unsubscribe(id uuid primary key,account uuid not null references accounts(id) on delete cascade,
                    type varchar(20) not null,token_hash varchar(64) not null unique,created_at timestamp with time zone not null default current_timestamp,used_at timestamp with time zone)
                """);
            s.execute("create table scheduler_locks(name varchar(60) primary key)");
            for(String job:List.of("identity-cleanup","notification-delivery","synthetic-feed"))s.execute("insert into scheduler_locks(name) values('"+job+"')");
            s.execute("alter table test_feeds add column consent_scope varchar(16) not null default 'personal' check(consent_scope='personal')");
            s.execute("alter table test_feeds add column revoked_at timestamp with time zone");
            s.execute("alter table test_feeds add column last_sync timestamp with time zone");
            s.execute("alter table ledger add column bank_external_id varchar(120)");
            s.execute("create unique index ledger_bank_external_id on ledger(owner_id,bank_external_id)");
            s.execute("update test_feeds set revoked_at=current_timestamp where enabled=false");
            s.execute("""
                create table bank_consents(id uuid primary key,account uuid not null references accounts(id) on delete cascade,
                    scope varchar(16) not null check(scope='personal'),provider varchar(30) not null,
                    granted_at timestamp with time zone not null,revoked_at timestamp with time zone)
                """);
            s.execute("create index bank_consent_owner on bank_consents(account,granted_at)");
            s.execute("alter table test_feeds add column consent_id uuid references bank_consents(id)");
        }
        try(var q=conn.createStatement();var rows=q.executeQuery("select account,connected_at,revoked_at from test_feeds")){
            while(rows.next()){
                UUID id=UUID.randomUUID(),owner=rows.getObject(1,UUID.class);
                try(var p=conn.prepareStatement("insert into bank_consents(id,account,scope,provider,granted_at,revoked_at) values(?,?,'personal','synthetic',?,?)")){
                    p.setObject(1,id);p.setObject(2,owner);p.setObject(3,rows.getObject(2));p.setObject(4,rows.getObject(3));p.executeUpdate();
                }
                try(var p=conn.prepareStatement("update test_feeds set consent_id=? where account=?")){p.setObject(1,id);p.setObject(2,owner);p.executeUpdate();}
            }
        }
    }
    @Override public void migrate(Context c)throws Exception{apply(c.getConnection());}
}

