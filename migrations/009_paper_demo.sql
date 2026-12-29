-- Additive, separate from strategy publication, entitlements and real execution.
create table if not exists strategy.paper_demos (
  owner text primary key references strategy.owners(id),
  version text not null check (version = 'synthetic-daily-v1'),
  status text not null check (status in ('active','paused','stopped')),
  state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<=16000),
  next_day date not null,
  revision bigint not null default 0,
  updated timestamptz not null default now()
);
create index if not exists paper_demos_due on strategy.paper_demos(next_day) where status='active';
