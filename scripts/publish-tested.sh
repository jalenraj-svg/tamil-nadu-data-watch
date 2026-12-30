#!/usr/bin/env bash
# Publishes a commit to main from a workflow, only after the same tests as for a pull request have passed on exactly this commit.
# main accepts nothing else. Needs GH_TOKEN with contents and actions write.
#   publish-tested.sh <name> rebase           the current commit, on top of main
#   publish-tested.sh <name> merge <commit>   a commit, merged into main
#   publish-tested.sh <name> direct <commit>  a pushed commit that already contains main; its own push started the tests
# GitHub does not count tests started by hand (workflow_dispatch) for a protected branch, and a workflow's own push starts none.
# So main can refuse "rebase" and "merge". The commit then stays on its auto/ branch: open a pull request from it, and nothing is lost.
set -euo pipefail
name=$1 how=$2 extra=${3:-} branch="auto/$1-${GITHUB_RUN_ID:-local}" keep="" wait=${PUBLISH_WAIT:-5}
cleanup(){ [ -n "$keep" ] || [ "$how" = direct ] || git push -q origin --delete "$branch" 2>/dev/null || true; }
trap cleanup EXIT
# The number of the Checks run for a commit, started by the given event
find_run(){ local run=""; for _ in $(seq 24); do sleep "$wait"; run=$(gh run list --workflow checks.yml --commit "$1" --event "$2" --json databaseId --jq '.[0].databaseId // empty'); [ -z "$run" ] || break; done
  [ -n "$run" ] || { echo "::error::The checks did not start" >&2; return 1; }; echo "$run"; }
passed(){ gh run watch "$1" --exit-status --interval 10 >/dev/null || { echo "::error::The checks failed; nothing was published: ${GITHUB_SERVER_URL:-}/${GITHUB_REPOSITORY:-}/actions/runs/$1"; return 1; }; }
if [ "$how" = direct ]; then
  sha=$(git rev-parse "$extra"); run=$(find_run "$sha" push); passed "$run"; sleep "$wait"
  if git push -q origin "$sha:refs/heads/main"; then echo "Published $sha"; exit 0; fi
  echo "::error::main refused $sha. The branch is kept: bring in main and push again, or open a pull request."; exit 1
fi
for round in 1 2 3; do
  git fetch -q origin main; base=$(git rev-parse origin/main)
  if [ "$how" = rebase ]; then git rebase -q origin/main
  else git checkout -q -B publishing origin/main; git merge -q --no-ff -m "Add images from ${GITHUB_REF_NAME:-$name}" "$extra"; fi
  sha=$(git rev-parse HEAD)
  [ "$sha" != "$base" ] || { echo "Nothing to publish"; exit 0; }
  git push -q -f origin "HEAD:refs/heads/$branch"
  gh workflow run checks.yml --ref "$branch"
  run=$(find_run "$sha" workflow_dispatch); passed "$run"
  if git push -q origin "$sha:refs/heads/main"; then echo "Published $sha"; exit 0; fi
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" = "$base" ]; then keep=1; echo "::error::main refused a tested commit. It is kept on $branch: open a pull request from that branch."; exit 1; fi
  echo "main has moved; trying again"; sleep "$wait"
done
keep=1; echo "::error::main moved three times. The commit is kept on $branch: open a pull request from that branch."; exit 1
