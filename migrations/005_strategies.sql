-- Additive and isolated from the public data API. Access only from server and trusted worker.
CREATE SCHEMA IF NOT EXISTS strategy;
REVOKE ALL ON SCHEMA strategy FROM PUBLIC;
CREATE TABLE IF NOT EXISTS strategy.owners(
 id text PRIMARY KEY, agent_hash text UNIQUE, agent_until timestamptz, created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS strategy.datasets(
 id text PRIMARY KEY, digest text NOT NULL, bars jsonb NOT NULL, updated timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS strategy.jobs(
 id uuid PRIMARY KEY, owner text NOT NULL REFERENCES strategy.owners, session uuid NOT NULL,
 prompt text NOT NULL, provider text NOT NULL, plan jsonb NOT NULL, spec jsonb NOT NULL,
 dataset text NOT NULL REFERENCES strategy.datasets, family text NOT NULL,
 created timestamptz NOT NULL DEFAULT now(), finished timestamptz, lease uuid, expires timestamptz,
 attempts int NOT NULL DEFAULT 0, step int NOT NULL DEFAULT 0, events jsonb NOT NULL,
 status text NOT NULL CHECK(status IN ('queued','running','completed','cancelled','paused','failed')),
 metrics jsonb, report jsonb, ledger jsonb, robustness jsonb, review text CHECK(review IN ('requested','approved','withdrawn')),
 consent_at timestamptz, approved_at timestamptz, cohort text, stage text CHECK(stage IN ('exploratory','validated','forward')),
 UNIQUE(owner,id));
CREATE INDEX IF NOT EXISTS strategy_history ON strategy.jobs(owner,created DESC);
CREATE INDEX IF NOT EXISTS strategy_queue ON strategy.jobs(status,expires) WHERE status IN ('queued','running');
ALTER TABLE strategy.owners ADD COLUMN IF NOT EXISTS inbox jsonb;
CREATE INDEX IF NOT EXISTS strategy_job_time ON strategy.jobs(created);
CREATE INDEX IF NOT EXISTS strategy_owner_time ON strategy.owners(created);
CREATE TABLE IF NOT EXISTS strategy.evaluations(
 job uuid PRIMARY KEY REFERENCES strategy.jobs, methodology text NOT NULL, notes text NOT NULL, evaluated timestamptz DEFAULT now(),
 rights_confirmed boolean NOT NULL DEFAULT false, eligible boolean NOT NULL DEFAULT false, holdout_id text UNIQUE);
