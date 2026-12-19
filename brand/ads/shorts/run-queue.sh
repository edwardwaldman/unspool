#!/usr/bin/env bash
# Build every id listed in sheets/queue.txt that has no mp4 yet, one after another (make.py), logging to sheets/queue.log.
cd "$(dirname "$0")"; PY=../tools/.venv/bin/python
while true; do
  next=""
  while read -r id; do [ -z "$id" ] && continue; [ -f "../../social/unspool-ad-$id.mp4" ] || [ -f "$id/FAILED" ] || { next=$id; break; }; done < sheets/queue.txt
  [ -z "$next" ] && { sleep 20; continue; }
  echo "=== $next $(date +%T)" >> sheets/queue.log
  $PY make.py "$next" </dev/null >> sheets/queue.log 2>&1 || { echo "FAILED $next" >> sheets/queue.log; touch "$next/FAILED"; }
done
