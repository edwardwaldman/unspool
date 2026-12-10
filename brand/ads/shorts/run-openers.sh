#!/usr/bin/env bash
# Retrofit the "You guys chose" opener onto every short listed in sheets/openers.txt that has a cut but no opener yet.
cd "$(dirname "$0")"; PY=../tools/.venv/bin/python
grep -v '^#' sheets/openers.txt | while IFS='|' read -r id act other q1 q2; do
  id=$(echo $id); [ -n "$id" ] || continue
  [ -f "$id/mix-open.wav" ] && [ "${1:-}" != "--all" ] && continue
  [ -f "$id/mix.wav" ] && [ -d "$id/frames" ] || { echo "skip $id: no cut yet"; continue; }
  $PY opener.py "$id" </dev/null --action "$(echo $act)" --other "$(echo $other)" --q "$(echo $q1)|$(echo $q2)" </dev/null 2>&1 | grep -v "check: PASS" || echo "FAILED $id"
done
