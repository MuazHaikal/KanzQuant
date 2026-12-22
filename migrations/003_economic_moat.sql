CREATE SCHEMA IF NOT EXISTS moat;
REVOKE ALL ON SCHEMA moat FROM PUBLIC;

CREATE TABLE IF NOT EXISTS moat.snapshots (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  research_date date NOT NULL,
  methodology_version text NOT NULL,
  candidate_digest text NOT NULL UNIQUE,
  validation_reference text NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moat.assessments (
  snapshot_id bigint NOT NULL REFERENCES moat.snapshots(id),
  instrument_id uuid NOT NULL REFERENCES public.instruments(id),
  exchange text NOT NULL CHECK (exchange IN ('NASDAQ', 'NYSE')),
  components jsonb NOT NULL CHECK (jsonb_typeof(components) = 'object'),
  PRIMARY KEY (snapshot_id, instrument_id, exchange)
);

-- Preserve previous release metadata if upgrading an existing installation.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema = 'moat'
      AND table_name = 'snapshots' AND column_name = 'approval_reference'
  ) THEN
    ALTER TABLE moat.snapshots RENAME COLUMN approval_reference TO validation_reference;
  END IF;
END $$;

-- An append-only release log supports restoring a previous validated snapshot.
CREATE TABLE IF NOT EXISTS moat.releases (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  snapshot_id bigint REFERENCES moat.snapshots(id),
  released_at timestamptz NOT NULL DEFAULT now()
);
