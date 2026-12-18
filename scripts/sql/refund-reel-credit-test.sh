#!/usr/bin/env bash
# refund_reel_credit against every migration, on a throwaway local Postgres (never a real project): makes a scratch
# database on the server PGHOST/PGPORT/PGUSER point at, loads supabase-stubs.sql and supabase/migrations/*.sql in
# order, runs refund-reel-credit-test.sql (one PASS/FAIL line per check) and drops the database. Exits 1 on a failure.
#   PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres scripts/sql/refund-reel-credit-test.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
name="refund_test_$$"
err=$(mktemp)
psql -X -q -d postgres -c "create database $name" >/dev/null
trap 'rm -f "$err"; psql -X -q -d postgres -c "drop database if exists $name" >/dev/null' EXIT
psql -X -q -d "$name" -v ON_ERROR_STOP=1 -f "$here/supabase-stubs.sql" >/dev/null
for f in "$root"/supabase/migrations/*.sql; do
  psql -X -q -d "$name" -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>"$err" || { echo "migration failed: $f"; cat "$err"; exit 1; }
done
out=$(psql -X -q -tA -d "$name" -v ON_ERROR_STOP=1 -f "$here/refund-reel-credit-test.sql" | grep -v '^$')
echo "$out"
grep -q '^0 failed' <<<"$out"
