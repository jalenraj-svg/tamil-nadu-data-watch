#!/usr/bin/env bash
# Publishes the current commit to main from a workflow, only after the same tests as for a pull request have passed on exactly this commit.
# main accepts nothing else. Usage: publish-tested.sh <name> <rebase|merge> [commit to merge]. Needs GH_TOKEN with contents and actions write.
set -euo pipefail
name=$1 how=$2 extra=${3:-} branch="auto/$1-${GITHUB_RUN_ID:-local}"
cleanup(){ git push -q origin --delete "$branch" 2>/dev/null || true; }
trap cleanup EXIT
for round in 1 2 3; do
  git fetch -q origin main
  if [ "$how" = rebase ]; then git rebase -q origin/main
  else git checkout -q -B publishing origin/main; git merge -q --no-ff -m "Add images from ${GITHUB_REF_NAME:-$name}" "$extra"; fi
  sha=$(git rev-parse HEAD)
  [ "$sha" != "$(git rev-parse origin/main)" ] || { echo "Nothing to publish"; exit 0; }
  git push -q -f origin "HEAD:refs/heads/$branch"
  gh workflow run checks.yml --ref "$branch"
  run=""
  for _ in $(seq 24); do sleep 5; run=$(gh run list --workflow checks.yml --branch "$branch" --json databaseId,headSha --jq "[.[]|select(.headSha==\"$sha\")][0].databaseId // empty"); [ -z "$run" ] || break; done
  [ -n "$run" ] || { echo "::error::The checks did not start"; exit 1; }
  gh run watch "$run" --exit-status --interval 10 >/dev/null || { echo "::error::The checks failed; nothing was published: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$run"; exit 1; }
  # Refused only when main has moved meanwhile: then once more on top of the new main.
  if git push -q origin "$sha:refs/heads/main"; then echo "Published $sha"; exit 0; fi
  echo "main was not updated; trying again"; sleep 5
done
echo "::error::main was not updated after three attempts"; exit 1
