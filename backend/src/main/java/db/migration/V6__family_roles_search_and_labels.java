package db.migration;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import java.sql.Connection;

public final class V6__family_roles_search_and_labels extends BaseJavaMigration {
    public static void apply(Connection c)throws Exception{
        try(var s=c.createStatement()){
            s.execute("alter table members add column role varchar(8) not null default 'MEMBER' check(role in ('OWNER','ADMIN','MEMBER','VIEWER'))");
            s.execute("update members set role='OWNER' where account in (select creator from families where families.id=members.family)");
            s.execute("create index ledger_owner_scope_date on ledger(owner_id,family,booked_on,id)");
            s.execute("create index ledger_family_scope_date on ledger(family,booked_on,id)");
            if(c.getMetaData().getDatabaseProductName().equals("PostgreSQL")){
                s.execute("create extension if not exists pg_trgm");
                s.execute("create index ledger_description_trgm on ledger using gin (description gin_trgm_ops)");
            }
            s.execute("""
                create table transaction_labels(
                    transaction_id uuid primary key references ledger(id) on delete cascade,
                    owner_id uuid not null references accounts(id) on delete cascade,
                    family uuid references families(id) on delete cascade,
                    description varchar(120) not null,
                    category varchar(32) not null,
                    created_at timestamp with time zone not null default current_timestamp,
                    updated_at timestamp with time zone not null default current_timestamp,
                    version bigint not null default 0 check(version>=0)
                )
                """);
            s.execute("create index transaction_label_owner on transaction_labels(owner_id,family)");
        }
    }
    @Override public void migrate(Context c)throws Exception{apply(c.getConnection());}
}

