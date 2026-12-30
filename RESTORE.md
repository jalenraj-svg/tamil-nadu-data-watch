# Restoring from the private copy

Two private copies exist. D1 Time Travel restores the main database to any minute of the last 30 days. The backup database `tndw-private-backup` holds a row-by-row copy that does not expire (job `backup`, one round a day).

1. Create an empty D1 database. Never restore over the live one.
2. Apply `drizzle/*.sql` to it in order.
3. For each table in `copy.tbl` (`records`, `record_sources`, `revisions`, `aliases`, `partners`, `partner_tasks`, `tender_watch`, `daily`, `verify_queue`), read `body` from `copy` in pages ordered by `k` and insert the JSON objects with `INSERT INTO <table>(<columns>) SELECT value->>'<column>', ... FROM json_each(?)`.
4. Restore `correction_submissions` from the table of the same name in the backup database.
5. Compare row counts, then rebuild the search index and saved pages by running the nightly jobs.
6. Only then point the Worker at the restored database in `wrangler.jsonc`.

Earlier versions of changed rows are in the table `earlier`. Never put dumps of these databases in this repository.

Last drill: 31 December 2026, into a separate database `tndw-restore-drill`. All rows of the tables then copied were restored (31,327 records) and matched the live database, apart from rows changed after they were copied: the copy can be up to a day behind. Search worked on the restored records.
