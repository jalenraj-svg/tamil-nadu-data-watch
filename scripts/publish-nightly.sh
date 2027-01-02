#!/usr/bin/env bash
# Publishes what a nightly collector handed over, through an ordinary pull request that must pass the same tests as any other.
#   publish-nightly.sh <name> patch <file> | images <commit>
# GH_TOKEN   the workflow's own token: pushes the auto/ branch and merges. It has no way round the protection of main.
# PR_TOKEN   the publishing App's token: only opens, comments on and closes pull requests. A pull request opened with it starts the tests, one
#            opened with GH_TOKEN would not. Without it nothing is merged: the result waits on its auto/ branch, as before.
# Runs from main. Nothing from the branch or the handed-over file is executed.
set -euo pipefail
name=$1 how=$2 what=$3 repo=${GITHUB_REPOSITORY:?} run=${GITHUB_RUN_ID:-0}-${GITHUB_RUN_ATTEMPT:-1} wait=${PUBLISH_WAIT:-15}
[[ $name =~ ^(documents|notices|parliament|tenders|worldbank|images)$ ]] || { echo "::error::Unknown job"; exit 1; }
tools=$(mktemp -d); cp scripts/publish-guard.mjs scripts/validate-images.mjs "$tools/"
pr(){ GH_TOKEN=$PR_TOKEN gh api "$@"; }
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
# The result of one test for a commit, from GitHub Actions itself (app 15368): success, pending or failed.
state(){ gh api "repos/$repo/commits/$1/check-runs?app_id=15368&per_page=100" --jq "[.check_runs[]|select(.name==\"$2\")]|sort_by(.started_at)|last|if .==null or .status!=\"completed\" then \"pending\" elif .conclusion==\"success\" then \"success\" else \"failed\" end"; }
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
  if [ -z "${PR_TOKEN:-}" ]; then echo "::notice::Automatic publishing is off. The checked result waits on $branch."; exit 0; fi
  number=$(pr -X POST "repos/$repo/pulls" -f head="$branch" -f base=main -f title="Nightly results: $name" -f body="Made by the nightly collector. Merged by itself once the required tests pass; a failed test leaves it open for a person." --jq .number)
  echo "Pull request $number"; result=pending
  for _ in $(seq 160); do sleep "$wait"; a=$(state "$sha" test || echo pending); b=$(state "$sha" browser || echo pending)
    case "$a$b" in *failed*) result=failed; break;; successsuccess) result=success; break;; esac; done
  if [ "$result" != success ]; then
    pr -X POST "repos/$repo/issues/$number/comments" -f body="Not merged: the tests are $result. A person should look at it." >/dev/null || true
    echo "::error::The tests are $result; pull request $number stays open and main is unchanged."; exit 1; fi
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" = "$base" ] && gh api -X PUT "repos/$repo/pulls/$number/merge" -f merge_method=merge -f sha="$sha" >/dev/null; then
    git push -q origin --delete "$branch" || true; echo "Published $sha"; exit 0; fi
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" = "$base" ]; then echo "::error::main refused pull request $number. It stays open."; exit 1; fi
  # main moved while the tests ran. The result is put on the new main and tested again.
  pr -X PATCH "repos/$repo/pulls/$number" -f state=closed >/dev/null; git push -q origin --delete "$branch" || true; echo "main has moved; trying again"
done
echo "::error::main moved three times. The next run publishes this."; exit 1
