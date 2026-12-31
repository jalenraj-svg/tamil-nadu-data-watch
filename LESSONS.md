# Lessons from fixed problems

Read this before changing amounts, search, pages or generated files. Add a line when you close an issue that could happen again. Numbers are issue or pull request numbers.

## Records and amounts
- Government subjects spell units in many ways ("Rs.90.50 laksh", "Rs.60/- lakhs"). Add the real wording as a test case. (#163)
- A better reading rule does not fix stored rows by itself. Run the recheck again, and keep the old value in the record's history. (#163, #176)
- An official list can point to a file that no longer opens. Keep the link, say what happened and on which date. (#167)
- A total needs its denominator: say what was counted and what was left out. (#149)

## Search and pages
- A filter chosen in one search, such as district, must carry into every other search it starts. (#165)
- An address that does not exist must answer "page not found", not show the home page. (#166)
- When an outside archive is slow, give a bounded answer or the saved copy and say which it is. (#122, #124)
- Tamil text is longer than English. Let it wrap, and check both languages on phone and desktop: GitHub, Actions, **Site check**.

## Working method
- Checks started with `workflow_dispatch` do not satisfy a protected branch, even when they pass on the same commit. Only `push` and pull request events count. (#198)
- Check which plan and limits apply before calling usage too high. The account is on Workers Paid. (#164)
- Never hand-merge `worker/index.js`, `public/app.js` or `public/style.css`. Merge `main`, then run `npm run assemble`.
- A fix is done only when it is seen on the live site or in the stored data.
