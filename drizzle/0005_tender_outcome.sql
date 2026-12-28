-- What the tender archive says became of a watched tender: 'cancelled', 'awarded' or 'relisted' (open again), with the archive's own date or none.
ALTER TABLE tender_watch ADD COLUMN outcome TEXT;
ALTER TABLE tender_watch ADD COLUMN outcome_at TEXT;
