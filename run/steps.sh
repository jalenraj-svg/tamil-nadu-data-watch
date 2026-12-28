MADE=$(node -p 'JSON.parse(require("fs").readFileSync("bulk/manifest.json")).tables[0].files[0].generated_at')
node run/tender-summary.mjs bulk/tenders.csv.gz "$MADE" run/out && node run/check.mjs bulk/tenders.csv.gz
