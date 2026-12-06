#!/usr/bin/env bash
# Checks every commit of a push or pull request: secrets added and later removed are caught too
# Usage: check-commits.sh secrets|messages, with BASE_SHA and HEAD_SHA in the environment
set -euo pipefail

mode=${1:-}
case "$mode" in
  # A merge commit can add content of its own, so secrets are also scanned there
  secrets) filter=() ;;
  # Merge messages are written by git and do not follow the convention
  messages) filter=(--no-merges) ;;
  *)
    echo "Usage: check-commits.sh secrets|messages" >&2
    exit 2
    ;;
esac

empty_tree=$(git hash-object -t tree /dev/null)
head=${HEAD_SHA:-HEAD}
base=${BASE_SHA:-}

# A new branch or a forced push has no usable base, the whole history of the head is checked
if [ -n "$base" ] && git rev-parse -q --verify "$base^{commit}" > /dev/null; then
  range="$base..$head"
else
  range="$head"
fi
commits=$(git rev-list ${filter[@]+"${filter[@]}"} --reverse "$range")

status=0
for commit in $commits; do
  if [ "$mode" = secrets ]; then
    # The first parent shows everything a merge brought into the branch
    parent=$(git rev-parse -q --verify "$commit^1" || echo "$empty_tree")
    node scripts/detect-secrets.mjs "$parent" "$commit" || status=1
  else
    git log -1 --format=%B "$commit" > "${RUNNER_TEMP:-/tmp}/commit-message"
    node scripts/validate-commit-msg.mjs "${RUNNER_TEMP:-/tmp}/commit-message" || status=1
  fi
done

exit "$status"
