-- Optional, public, case-normalised pseudonym; never expose owner IDs.
ALTER TABLE strategy.owners ADD COLUMN IF NOT EXISTS contributor_name text;
CREATE UNIQUE INDEX IF NOT EXISTS strategy_contributor_name_unique ON strategy.owners (lower(contributor_name)) WHERE contributor_name IS NOT NULL;
