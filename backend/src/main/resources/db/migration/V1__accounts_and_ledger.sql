create table accounts (
    id uuid primary key,
    email varchar(254) not null unique,
    password_hash varchar(100) not null,
    language varchar(10) not null default 'en-IN',
    display_currency varchar(3) not null default 'INR',
    created_at timestamp with time zone default current_timestamp not null
);
create table ledger (
    id uuid primary key,
    owner_id uuid not null references accounts(id),
    description varchar(120) not null,
    amount numeric(18,2) not null check (amount > 0),
    currency varchar(3) not null,
    kind varchar(7) not null check (kind in ('INCOME','EXPENSE')),
    booked_on date not null,
    created_at timestamp with time zone default current_timestamp not null
);
create index ledger_owner_date on ledger(owner_id, booked_on desc);
