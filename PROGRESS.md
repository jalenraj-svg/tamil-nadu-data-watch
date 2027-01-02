# Progress report

Newest first. One entry a day. Security details are not recorded here.

## 2 January 2027

**Completed**
- Full test of pages, data, search, pictures, speed, automation and addresses. Fixed: Download PNG (failed since 29 December), wrong districts for offices that serve several, old figures shown as the amount of an order, a wrong file counted as verified, pictures chosen from look-alike words, search by date and by grouped figures (#278 to #282).
- Back, Forward and refresh return to the same place (#283).
- My Data Watch: saved and recent records, searches, watched tenders, follows, previews, offline copy, text size and low-data mode, all kept in the reader's browser (#284).

**Remaining**
- Documents to read before correcting: see the comment of 2 January on #152.
- Owner: automatic publishing of nightly results to the protected branch still needs a person or Claude to merge.
- Not tested: Firefox, Safari, real phones and screen readers.

**Spending:** unchanged.

## 31 December 2026

**Completed**
- `main` is protected: the `test` and `browser` checks are required (set up by the owner with ChatGPT).
- First round of the private copy finished (32,389 rows) and the restore drill passed: a separate database matched the live one, apart from rows changed after they were copied. Deadline history, daily counts and the check queue are now copied too (not yet drilled).
- The home tender total says when it was counted. Deep search forgives a letter missing from a short word. Gazette parts are read nightly.
- Government orders and the weekly Gazette are up to date to 30 December (checked in a browser).

- Morning run: the midnight refresh finished without failing lists (2 new, 0 updated, 255 unchanged, 0 duplicate rows). The document text and comparisons that a workflow could not publish at night were recovered (#198), the workflows no longer lose such results (#199), and five orders got checked facts (#200).

**Verification numbers:** 188 contributor readings public after a second AI review, 2 held.

**Speed, first search / repeat:** records and deep search about 1 second / under 0.1 seconds; tender searches 2.5 to 6 seconds / under 0.1 seconds (they wait for the third-party archive).

**Remaining**
- Automatic publication to the protected branch does not work: GitHub does not count checks that a workflow started. Results are now kept on an `auto/` branch and Claude's morning run publishes them. Owner: decide whether a workflow may publish by itself (this would change the protection).
- Owner: decide on the off-account backup; the drill database `tndw-restore-drill` may be deleted.
- Extraordinary Gazette: check the official list for anything after 22 December (#178).
- PDF verification and Gazette gaps (#152), missing documents on cms.tn.gov.in (#148), circulars (#48), CSV downloads and API notes.

**Spending:** unchanged, the 5 USD monthly Workers plan.

## 30 December 2026

**Completed**
- Contributor readings are public only after comparison with the official file. New ones are held until compared.
- 190 earlier readings compared with official files by a second AI review (no person has checked them): 188 restored, with unconfirmed items removed; 2 held. The originals are kept in the database.
- Picture files: only drawing instructions are accepted.
- Search limit for each address (approximate), processor-time limit, cached answers. Long Tamil deadline searches work again.
- Daily private copy of records, history and contributor data, with `RESTORE.md`.

**Remaining**
- Owner: protect the `main` branch in GitHub settings (the assistant's access cannot).
- Owner: choose an off-account backup.
- Restore drill, after the first copy round is complete.
- Held readings: `go-go-ms-199` (the official list and the PDF give different amounts) and `go-cmda-ms-195-2026-10-26` (the official file was not found).
- To check: the date of `go-hmp-e-114-2025` differs from the date on the order.
- Search speed in Tamil, in deep search and in tenders; tender counts that differ between pages; no records dated after 23 December; missing documents on cms.tn.gov.in; circulars; CSV downloads and API notes.

**Spending:** the 5 USD monthly Workers plan. No other subscription. Budget alerts are set at 5, 10, 25 and 50 USD.
