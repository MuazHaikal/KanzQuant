-- Independent, additive Google customer identity for KanzQuant production.
-- Does not activate Stripe subscriptions or alter existing research records.
create table if not exists strategy.customer_accounts (
  google_subject text primary key,
  owner text not null unique references strategy.owners(id),
  stripe_customer text unique,
  checkout_id uuid,
  checkout_until timestamptz,
  risk_blocked boolean not null default false,
  reconciliation bigint not null default 0
);
create table if not exists strategy.customer_sessions (
  digest text primary key,
  owner text not null references strategy.customer_accounts(owner) on delete cascade,
  expires_at timestamptz not null
);
create sequence if not exists strategy.billing_reconciliation;
revoke all on strategy.customer_accounts, strategy.customer_sessions from public;
revoke all on sequence strategy.billing_reconciliation from public;
