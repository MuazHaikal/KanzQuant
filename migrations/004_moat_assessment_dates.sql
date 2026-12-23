-- A focused release carries forward its previous listing-level dates.
ALTER TABLE moat.assessments
  ADD COLUMN IF NOT EXISTS reviewed_on date,
  ADD COLUMN IF NOT EXISTS published_on date;
