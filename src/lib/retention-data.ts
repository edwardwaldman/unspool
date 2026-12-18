import "server-only";
import { supabaseConfigured } from "./config";
import type { AccountRow, RevenueRow, VisitorRow } from "./retention";
import { adminClient } from "./supabase/admin";

// The owner page /owner/retention's numbers, from the database functions in
// supabase/migrations/20261218010000_retention_analytics.sql. Counts only: no row here names a person.

export const RETENTION_MIGRATION = "supabase/migrations/20261218010000_retention_analytics.sql";
/** How far back the cohorts go: the visit log keeps 90 days, so 12 weeks at most (8 by default, the faster read). */
export const RETENTION_WEEKS = { default: 8, max: 12 } as const;

export type RetentionReport =
  | { state: "ok"; weeks: number; at: string; visitors: VisitorRow[]; accounts: AccountRow[]; revenue: RevenueRow[] }
  /** The migration isn't applied yet (or the API hasn't seen it): the page says so plainly. */
  | { state: "not_applied"; weeks: number; at: string; migration: string }
  /** No Supabase settings here (a local copy without the keys). */
  | { state: "not_configured"; weeks: number; at: string }
  | { state: "failed"; weeks: number; at: string; error: string };

/** PostgREST's "no such function in the schema cache": the migration hasn't been applied. */
const MISSING_FUNCTION = "PGRST202";

type RpcError = { code?: string; message?: string } | null;
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

/** Numbers come back as numbers (bigint sums can arrive as strings); dates as yyyy-mm-dd. */
function clean<T extends Record<string, unknown>>(rows: unknown): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => Object.fromEntries(Object.entries(r as Record<string, unknown>).map(([k, v]) => [k, k === "cohort_week" || k === "source" || k === "currency" ? String(v ?? "").slice(0, 40) : num(v)])) as T);
}

export function retentionWeeks(asked: string | null): number {
  const n = Number(asked);
  return Number.isInteger(n) && n >= 1 && n <= RETENTION_WEEKS.max ? n : RETENTION_WEEKS.default;
}

/** All three tables, read in parallel. Never throws: a database problem comes back as a state the page can show. */
export async function retentionReport(weeks: number): Promise<RetentionReport> {
  const at = new Date().toISOString();
  if (!supabaseConfigured) return { state: "not_configured", weeks, at };
  try {
    const db = adminClient();
    const [v, a, r] = await Promise.all([
      db.rpc("retention_visitors", { p_weeks: weeks }),
      db.rpc("retention_accounts", { p_weeks: weeks }),
      // Payers are fewer and their cohorts older: the revenue table looks back further (the payment log is kept).
      db.rpc("retention_revenue", { p_weeks: Math.max(weeks, 12) }),
    ]);
    const errors = [v.error, a.error, r.error].filter(Boolean) as NonNullable<RpcError>[];
    if (errors.some((e) => e.code === MISSING_FUNCTION)) return { state: "not_applied", weeks, at, migration: RETENTION_MIGRATION };
    if (errors.length) {
      console.error("[retention] report failed", errors.map((e) => `${e.code}: ${e.message}`).join("; "));
      return { state: "failed", weeks, at, error: errors[0].code ?? "error" };
    }
    return { state: "ok", weeks, at, visitors: clean<VisitorRow>(v.data), accounts: clean<AccountRow>(a.data), revenue: clean<RevenueRow>(r.data) };
  } catch (err) {
    console.error("[retention] report failed", err);
    return { state: "failed", weeks, at, error: "unreachable" };
  }
}
