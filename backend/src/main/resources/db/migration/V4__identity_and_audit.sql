alter table accounts add column verified_at timestamp with time zone;
alter table accounts add column is_demo boolean not null default false;

-- Only recognize the original generated address format with its seeded ledger.
update accounts set is_demo=true
where email like 'sample-________-___@example.test'
  and exists(select 1 from ledger where owner_id=accounts.id and description='Apartment rent')
  and exists(select 1 from ledger where owner_id=accounts.id and description='Salary' and amount=125000);
create index demo_expiration on accounts(is_demo,created_at);

create table auth_sessions (
  id uuid primary key,
  account uuid not null references accounts(id) on delete cascade,
  expires_at timestamp with time zone not null,
  revoked_at timestamp with time zone,
  unique(id,account)
);
create index session_account on auth_sessions(account);

create table refresh_tokens (
  id uuid primary key,
  family_id uuid not null,
  account uuid not null,
  token_hash varchar(64) not null unique,
  expires_at timestamp with time zone not null,
  revoked_at timestamp with time zone,
  replaced_by uuid,
  user_agent varchar(256) not null,
  foreign key(family_id,account) references auth_sessions(id,account) on delete cascade
);
create index refresh_session on refresh_tokens(family_id);

create table account_tokens (
  id uuid primary key,
  account uuid not null references accounts(id) on delete cascade,
  purpose varchar(12) not null check(purpose in ('VERIFY','RESET')),
  token_hash varchar(64) not null unique,
  expires_at timestamp with time zone not null,
  used_at timestamp with time zone
);
create index account_tokens_owner on account_tokens(account,purpose);

create table family_invites (
  id uuid primary key,
  family uuid not null references families(id) on delete cascade,
  email varchar(254) not null,
  invited_at timestamp with time zone default current_timestamp not null,
  unique(family,email)
);
create index invite_email on family_invites(email);
-- Preserve existing unaccepted invitations without giving them membership.
insert into family_invites(id,family,email)
 select m.account,m.family,a.email from members m join accounts a on a.id=m.account where m.accepted=false;
delete from members where accepted=false;

create table audit_events (
  id uuid primary key,
  occurred_at timestamp with time zone default current_timestamp not null,
  actor uuid references accounts(id) on delete set null,
  event_type varchar(48) not null,
  related_id uuid
);
create index audit_actor_time on audit_events(actor,occurred_at);
