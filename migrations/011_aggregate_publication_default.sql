-- Explicit workspace-wide public-summary preference for an already-connected owner.
ALTER TABLE strategy.owners ADD COLUMN IF NOT EXISTS aggregate_publication_default boolean NOT NULL DEFAULT false;
