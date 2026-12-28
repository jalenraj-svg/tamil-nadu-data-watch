-- Verification. vstate: null means "what the source's own type says" (official list or third party), so no existing official row is written.
-- link_key: the document address in one spelling, set only for third-party records; its partial index therefore holds only those.
ALTER TABLE records ADD COLUMN vstate TEXT;
ALTER TABLE records ADD COLUMN link_key TEXT;
CREATE INDEX IF NOT EXISTS records_link_key ON records(link_key) WHERE link_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS verify_queue (record_id TEXT PRIMARY KEY, reason TEXT, prio INTEGER NOT NULL DEFAULT 3, due TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, claimed_until TEXT, result TEXT, checked_at TEXT) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS verify_queue_due ON verify_queue(prio,due);
-- The few orders that came from a third-party index and link to the official file.
UPDATE records SET link_key=substr(source,9) WHERE origin='index';
INSERT OR IGNORE INTO verify_queue(record_id,reason,prio,due) SELECT id,'third',3,'2026-01-01' FROM records WHERE origin='index' AND same_as IS NULL;
-- Official records that state Rs.100 crore or more. New ones are added as they are stored.
INSERT OR IGNORE INTO verify_queue(record_id,reason,prio,due) SELECT id,'amount',1,'2026-01-01' FROM records WHERE amount>=1e9 AND origin<>'index' AND same_as IS NULL;
