CREATE TABLE IF NOT EXISTS correction_submissions (
 id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
 record_ref TEXT NOT NULL, description TEXT NOT NULL,
 evidence_url TEXT, status TEXT NOT NULL DEFAULT 'pending'
);
