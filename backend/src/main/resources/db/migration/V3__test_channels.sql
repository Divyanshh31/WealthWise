create table outbox(
  account uuid not null references accounts(id),
  sent_on date not null, subject varchar(120) not null, body text not null,
  primary key(account,sent_on)
);
create table test_feeds(
  account uuid primary key references accounts(id),
  enabled boolean not null,
  connected_at timestamp with time zone not null,
  last_event timestamp with time zone
);
