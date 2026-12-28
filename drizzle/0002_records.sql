CREATE TABLE IF NOT EXISTS records (
 n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE,
 grp TEXT NOT NULL, kind TEXT NOT NULL,
 ref TEXT NOT NULL, dept TEXT NOT NULL, title TEXT NOT NULL, date TEXT NOT NULL,
 issue INTEGER, amount REAL, amb INTEGER, source TEXT NOT NULL, archive TEXT NOT NULL,
 origin TEXT NOT NULL, go_key TEXT, go_ref TEXT, extra TEXT
);
CREATE INDEX IF NOT EXISTS records_grp_date ON records(grp,date);
CREATE INDEX IF NOT EXISTS records_dept_date ON records(dept,date);
CREATE INDEX IF NOT EXISTS records_go_key ON records(go_key) WHERE go_key IS NOT NULL;
CREATE VIRTUAL TABLE IF NOT EXISTS records_fts USING fts5(ref,dept,title,go_ref,content='records',content_rowid='n',tokenize="unicode61 categories 'L* N* Co Mn Mc'");
CREATE TRIGGER IF NOT EXISTS records_ai AFTER INSERT ON records BEGIN INSERT INTO records_fts(rowid,ref,dept,title,go_ref) VALUES(new.n,new.ref,new.dept,new.title,new.go_ref); END;
CREATE TRIGGER IF NOT EXISTS records_au AFTER UPDATE OF ref,dept,title,go_ref ON records BEGIN INSERT INTO records_fts(records_fts,rowid,ref,dept,title,go_ref) VALUES('delete',old.n,old.ref,old.dept,old.title,old.go_ref); INSERT INTO records_fts(rowid,ref,dept,title,go_ref) VALUES(new.n,new.ref,new.dept,new.title,new.go_ref); END;
CREATE TABLE IF NOT EXISTS aliases (old_id TEXT PRIMARY KEY, id TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS jobs (
 name TEXT PRIMARY KEY, kind TEXT NOT NULL, part TEXT, label TEXT, year INTEGER, prio INTEGER NOT NULL DEFAULT 1,
 due TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, listed INTEGER, stored INTEGER, hash TEXT, note TEXT, error TEXT, done_at TEXT
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS jobs_due ON jobs(due);
CREATE TABLE IF NOT EXISTS tender_watch (
 tender_id TEXT PRIMARY KEY, title TEXT, org TEXT, value REAL, published_at TEXT,
 closing_at TEXT, first_closing_at TEXT, changed_at TEXT, notices INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS tender_watch_closing ON tender_watch(closing_at);
CREATE INDEX IF NOT EXISTS tender_watch_changed ON tender_watch(changed_at) WHERE changed_at IS NOT NULL;
