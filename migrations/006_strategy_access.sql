-- Sandbox-only paid-access pilot. Apply only to an isolated preview database.
-- No live payment or commercial release is implied by these records.
CREATE TABLE IF NOT EXISTS strategy.access_grants (
 owner text PRIMARY KEY REFERENCES strategy.owners(id),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 reference text NOT NULL CHECK(length(reference) BETWEEN 3 AND 200)
);
CREATE TABLE IF NOT EXISTS strategy.reuse_clearances (
 job uuid PRIMARY KEY REFERENCES strategy.jobs(id),
 cleared_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 reference text NOT NULL CHECK(length(reference) BETWEEN 3 AND 200)
);
ALTER TABLE strategy.jobs ADD COLUMN IF NOT EXISTS source_job uuid REFERENCES strategy.jobs(id);
REVOKE ALL ON strategy.access_grants, strategy.reuse_clearances FROM PUBLIC;
