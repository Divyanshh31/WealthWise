create table families(id uuid primary key, label varchar(80) not null, creator uuid not null references accounts(id));
create table members(
    account uuid primary key references accounts(id),
    family uuid not null references families(id),
    accepted boolean not null
);
alter table ledger add column family uuid references families(id);
alter table ledger add column category varchar(32) default 'Other' not null;
create table items (
    id uuid primary key,
    owner_id uuid not null references accounts(id),
    family uuid references families(id),
    kind varchar(20) not null,
    payload text not null,
    created_at timestamp with time zone default current_timestamp not null
);
create index item_scope on items(family,owner_id);
create index family_ledger on ledger(family,booked_on);
create table reminders (
    account uuid primary key references accounts(id),
    enabled boolean not null,
    last_sent date
);
