-- Contributors who send records and document facts through /api/partner. Only a hash of each private code is kept.
CREATE TABLE IF NOT EXISTS partners (code_hash TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, day TEXT, sent INTEGER NOT NULL DEFAULT 0, asked INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL DEFAULT 0, facts INTEGER NOT NULL DEFAULT 0, last_at TEXT) WITHOUT ROWID;
-- Work handed out, so that several assistants never do the same thing. A task that is not finished in time is given out again.
CREATE TABLE IF NOT EXISTS partner_tasks (task TEXT PRIMARY KEY, until TEXT NOT NULL, done_at TEXT, tries INTEGER NOT NULL DEFAULT 0, note TEXT) WITHOUT ROWID;
