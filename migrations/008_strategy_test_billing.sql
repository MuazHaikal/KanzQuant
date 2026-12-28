-- Independent test billing on the production domain. This grants NO paid strategy execution.
alter table strategy.customer_accounts add column if not exists stripe_test_customer text unique;
create table if not exists strategy.test_access_grants (
 owner text primary key references strategy.owners(id),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 reference text not null check(length(reference) between 3 and 200)
);
revoke all on strategy.test_access_grants from public;
