# Pictures for paperwork and services

`scene-proposals.json` lists 66 kinds of subject, with drawing descriptions, alt text, paths and match rules. All 66 are rows in `SCENES.md` and rules in `src/shared.js`.

Draw only entries with `"generate": true` (57 of 66), one `batch` of at most ten per run, following `style_rules`. Entries with `"generate": false` give their reason.

A subject picture is used only when no kind of work matches. It is never used on tenders, staff, court or named-person matters, on rule and staff orders without an amount, or on loss subjects.
