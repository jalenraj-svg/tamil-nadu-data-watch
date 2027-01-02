#!/usr/bin/env bash
# Publishes what a nightly collector handed over, through an ordinary pull request that must pass the same tests as any other.
#   publish-nightly.sh <name> patch <file> | images <commit>
# GH_TOKEN   the workflow's own token: reads the checks, pushes the auto/ branch and, after the tests, main. The protection of main applies to it.
# PR_TOKEN   the publishing App's token: only opens, comments on and closes pull requests. A pull request opened with it starts the tests, one
#            opened with GH_TOKEN would not. Without it the result waits on its auto/ branch.
# The switch is an issue of the owner with the label "publishing-switch": open is on, closed is off. It is asked again until the last moment.
# Runs from main. Nothing from the branch or the handed-over file is executed.
set -euo pipefail
name=$1 how=$2 what=$3 repo=${GITHUB_REPOSITORY:?} run=${GITHUB_RUN_ID:-0}-${GITHUB_RUN_ATTEMPT:-1} wait=${PUBLISH_WAIT:-15} site=${SITE:-https://tamil-nadu-data-watch.tndatawatch.workers.dev}
[[ $name =~ ^(documents|notices|parliament|tenders|worldbank|images)$ ]] || { echo "::error::Unknown job"; exit 1; }
tools=$(mktemp -d); cp scripts/publish-guard.mjs scripts/validate-images.mjs "$tools/"
pr(){ GH_TOKEN=$PR_TOKEN gh api "$@"; }
say(){ pr -X POST "repos/$repo/issues/$number/comments" -f body="$1" >/dev/null || true; }
# No answer counts as off.
on(){ [ "$(gh api "repos/$repo/issues?state=open&labels=publishing-switch&creator=${repo%%/*}&per_page=5" --jq 'length' 2>/dev/null || echo 0)" = 1 ]; }
# The newest result of one test for exactly this commit, from GitHub Actions itself (app 15368): success, pending or failed.
state(){ gh api "repos/$repo/commits/$1/check-runs?app_id=15368&check_name=$2&filter=latest&per_page=100" --jq "[.check_runs[]|select(.name==\"$2\" and .head_sha==\"$1\")]|if length==0 or any(.[];.status!=\"completed\") then \"pending\" elif all(.[];.conclusion==\"success\") then \"success\" else \"failed\" end"; }
# The pull request is still open and still holds the commit that was tested. A person who closes it stops it.
ours(){ [ "$(pr "repos/$repo/pulls/$number" --jq '.state+" "+.head.sha+" "+.base.ref')" = "open $sha main" ]; }
live(){ curl -fsS --max-time 30 -H 'cache-control: no-cache' "$site$1"; }
healthy(){ live "/?check=$RANDOM" | grep -q 'id="main"' && live "/api/home?check=$RANDOM" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));process.exit(d.years&&d.latest?0:1)'; }
# The Cloudflare build of a commit on main failed. Asked only after the live files: a side branch may have a failed build of the same commit.
broken(){ [ "$(gh api "repos/$repo/commits/$1/check-runs?filter=latest&per_page=100" --jq '[.check_runs[]|select(.app.slug=="cloudflare-workers-and-pages" and .status=="completed" and .conclusion!="success" and .conclusion!="neutral" and .conclusion!="skipped")]|length' 2>/dev/null || echo 0)" != 0 ]; }
# The live site shows these files exactly as they are in a commit, and answers. Waits up to the given number of rounds.
shows(){ local commit=$1 rounds=${PUBLISH_ROUNDS:-$2} f ok; shift 2; for _ in $(seq "$rounds"); do ok=1
    for f in "$@"; do [ "$(live "${f#public}?check=$RANDOM" 2>/dev/null | git hash-object --stdin)" = "$(git rev-parse "$commit:$f")" ] || { ok=""; break; }; done
    if [ -n "$ok" ] && healthy; then return 0; fi
    sleep "$wait"; done; return 1; }
# What the last change on main brought to the site, and the two files that every page needs.
newest(){ { git log -1 --first-parent -m --name-only --diff-filter=AM --format= "$1" -- public | grep . | head -n 5 || true; git ls-tree --name-only "$1" public/app.js public/style.css; } | sort -u; }
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for round in 1 2 3; do
  git fetch -q origin main; base=$(git rev-parse origin/main); branch="auto/$name-$run-$round"
  git checkout -q -f -B publishing origin/main; git clean -fdq
  if [ "$how" = images ]; then git fetch -q origin "$what"; git merge -q --squash "$what" >/dev/null || { echo "::error::These pictures clash with main. Nothing was changed."; exit 1; }
  else git apply --index --3way --whitespace=nowarn "$what" >/dev/null 2>&1 || { echo "::error::The new results clash with a change on main. Nothing was published; the next run collects them again."; exit 1; }; fi
  if git diff --cached --quiet; then echo "Nothing to publish"; exit 0; fi
  git commit -q --no-verify -m "Nightly results: $name"; sha=$(git rev-parse HEAD)
  node "$tools/publish-guard.mjs" "$name" "$base" "$sha"
  if [ "$name" = images ]; then node "$tools/validate-images.mjs" --only-images origin/main; fi
  git push -q origin "HEAD:refs/heads/$branch"
  if [ -z "${PR_TOKEN:-}" ] || ! on; then echo "::notice::Automatic publishing is off. The checked result waits on $branch."; exit 0; fi
  number=$(pr -X POST "repos/$repo/pulls" -f head="$branch" -f base=main -f title="Nightly results: $name" -f body="Made by the nightly collector. Merged by itself once the required tests pass. Close it to stop it." --jq .number)
  echo "Pull request $number"; result=pending
  for _ in $(seq 160); do sleep "$wait"
    if ! on; then say "Stopped: automatic publishing was switched off. Nothing was merged."; echo "::notice::Switched off while waiting. Pull request $number stays open and main is unchanged."; exit 0; fi
    a=$(state "$sha" test || echo pending); b=$(state "$sha" browser || echo pending)
    case "$a$b" in *failed*) result=failed; break;; successsuccess) result=success; break;; esac; done
  if [ "$result" != success ]; then say "Not merged: the tests are $result. A person should look at it."; echo "::error::The tests are $result; pull request $number stays open and main is unchanged."; exit 1; fi
  # Nothing goes on top of a failed deployment: what is on main now must be live first. This holds until it is repaired.
  mapfile -t before < <(newest "$base")
  if ! shows "$base" 40 "${before[@]}" || broken "$base"; then say "@${repo%%/*} Not merged: the live site does not show what is on main, so an earlier deployment has failed or is stuck. Publishing waits until that is repaired."; echo "::error::An earlier deployment is not live. Nothing was published."; exit 1; fi
  if ! ours; then echo "::notice::Pull request $number was closed or changed by someone. Nothing was published."; exit 0; fi
  if ! on; then say "Stopped: automatic publishing was switched off. Nothing was merged."; echo "::notice::Switched off. Nothing was published."; exit 0; fi
  # main moves forward to the tested commit itself, in one step. If main has changed since, or a check is missing, GitHub refuses this.
  if git push -q origin "$sha:refs/heads/main" 2>/dev/null; then git push -q origin --delete "$branch" 2>/dev/null || true; echo "Published $sha"; break; fi
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" = "$base" ]; then say "main refused this commit. A person should look at it."; echo "::error::main refused pull request $number. It stays open."; exit 1; fi
  # main moved while the tests ran. The result is put on the new main and tested again.
  pr -X PATCH "repos/$repo/pulls/$number" -f state=closed >/dev/null; git push -q origin --delete "$branch" || true; echo "main has moved; trying again"
  [ "$round" != 3 ] || { echo "::error::main moved three times. The next run publishes this."; exit 1; }
done
# The live site must show the new files themselves, byte for byte, and still answer.
mapfile -t files < <(git diff --name-only --diff-filter=AM "$base" "$sha" -- public | head -n 5)
if ! shows "$sha" 60 "${files[@]}"; then
  say "@${repo%%/*} Published, but the live site does not show it or does not answer. Look at the Cloudflare build. Further publishing stops by itself until the site shows what is on main. To undo this change, press Revert here."
  echo "::error::Published $sha, but it is not live. Further publishing waits. To undo: open pull request $number and press Revert."; exit 1; fi
echo "Live: ${#files[@]} new file(s) checked on $site"
