// An in-memory stand-in for the Supabase project: PostgREST tables and RPCs, plus the auth admin user endpoints.
// supabase-js is pointed at it through its own `fetch` option (helpers/app.mts mocks lib/supabase/admin.ts with a
// client built on it), so the app's real query building runs and only the server is fake. Nothing goes over the
// network. It understands the filters the app uses (eq, neq, gt, gte, lt, lte, like, ilike, in, is, not.*, or=(...)),
// select lists, single()/maybeSingle(), count=exact, limit/offset/order, insert, upsert (on_conflict), update and delete.
import { randomUUID } from "node:crypto";

export type Row = Record<string, unknown>;
export type Call = { method: string; path: string; params: URLSearchParams; body: unknown };

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

/** Splits on commas outside quotes and parentheses. */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, quoted = false, cur = "";
  for (const ch of s) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && ch === "(") depth++;
    if (!quoted && ch === ")") depth--;
    if (!quoted && depth === 0 && ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const unquote = (s: string) => (s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1).replace(/\\(.)/g, "$1") : s);

function compare(v: unknown, arg: string): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || (/^-?\d+(\.\d+)?$/.test(String(v)) && /^-?\d+(\.\d+)?$/.test(arg))) return Number(v) - Number(arg);
  const a = Date.parse(String(v)), b = Date.parse(arg);
  if (Number.isFinite(a) && Number.isFinite(b)) return a - b;
  return String(v) < arg ? -1 : String(v) > arg ? 1 : 0;
}

const likeRe = (pattern: string, flags: string) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[%*]/g, ".*").replace(/_/g, ".")}$`, flags);

/** One PostgREST operator ("eq.5", "not.is.null", "in.(a,b)") against one value. */
export function matchesOp(v: unknown, op: string): boolean {
  if (op.startsWith("not.")) return !matchesOp(v, op.slice(4));
  const dot = op.indexOf(".");
  const kind = dot < 0 ? op : op.slice(0, dot);
  const arg = dot < 0 ? "" : op.slice(dot + 1);
  const isNull = v === null || v === undefined;
  switch (kind) {
    case "eq":
      return !isNull && String(v) === arg;
    case "neq":
      return !isNull && String(v) !== arg;
    case "gt":
      return (compare(v, arg) ?? 0) > 0 && !isNull;
    case "gte":
      return !isNull && (compare(v, arg) ?? -1) >= 0;
    case "lt":
      return !isNull && (compare(v, arg) ?? 1) < 0;
    case "lte":
      return !isNull && (compare(v, arg) ?? 1) <= 0;
    case "like":
      return !isNull && likeRe(arg, "").test(String(v));
    case "ilike":
      return !isNull && likeRe(arg, "i").test(String(v));
    case "in": {
      const list = splitTop(arg.replace(/^\(/, "").replace(/\)$/, "")).map(unquote);
      return !isNull && list.includes(String(v));
    }
    case "is":
      return arg === "null" ? isNull : arg === "true" ? v === true : arg === "false" ? v === false : false;
    default:
      throw new Error(`fake-supabase: operator "${kind}" is not supported (${op})`);
  }
}

/** "a.eq.1,b.is.null" (the inside of or=(...)): any one matches. */
function matchesOr(row: Row, expr: string): boolean {
  return splitTop(expr.replace(/^\(/, "").replace(/\)$/, "")).some((part) => {
    const dot = part.indexOf(".");
    return matchesOp(row[part.slice(0, dot)], part.slice(dot + 1));
  });
}

export function rowMatches(row: Row, params: URLSearchParams): boolean {
  for (const [col, f] of params) {
    if (RESERVED.has(col)) continue;
    if (col === "or") {
      if (!matchesOr(row, f)) return false;
    } else if (!matchesOp(row[col], f)) return false;
  }
  return true;
}

/** select=a,b,alias:c,d::text → those columns; "*" (or nothing) → the whole row. */
function project(row: Row, select: string | null): Row {
  if (!select || splitTop(select).some((c) => c.trim() === "*")) return { ...row };
  const out: Row = {};
  for (const raw of splitTop(select)) {
    const c = raw.trim();
    if (!c || c.includes("(")) continue; // embedded resources are not modelled
    const [alias, col] = c.includes(":") ? c.split(":") : [c, c];
    const name = col.split("::")[0];
    out[alias.split("::")[0]] = row[name];
  }
  return out;
}

export class FakeSupabase {
  tables = new Map<string, Row[]>();
  /** Unique keys per table (columns), so a plain insert that collides answers 409 like Postgres would. */
  unique = new Map<string, string[]>();
  rpcs = new Map<string, (args: Row) => unknown>();
  users = new Map<string, Row>();
  calls: Call[] = [];
  /** Set to make every request fail as if the database were unreachable. */
  down = false;

  rows(table: string): Row[] {
    let t = this.tables.get(table);
    if (!t) this.tables.set(table, (t = []));
    return t;
  }
  insert(table: string, ...rows: Row[]) {
    this.rows(table).push(...rows);
    return rows;
  }
  reset() {
    this.tables.clear();
    this.users.clear();
    this.calls = [];
    this.down = false;
  }
  /** Calls made to one table (or rpc/<name>), optionally only one method. */
  callsTo(path: string, method?: string) {
    return this.calls.filter((c) => c.path === path && (!method || c.method === method));
  }

  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (this.down) throw new TypeError("fetch failed (fake-supabase is down)");
    const req = input instanceof Request ? input : null;
    const url = new URL(req ? req.url : String(input));
    const method = (init?.method ?? req?.method ?? "GET").toUpperCase();
    const headers = new Headers(init?.headers ?? req?.headers);
    const text = init?.body != null ? String(init.body) : req ? await req.text() : "";
    const body = text ? JSON.parse(text) : null;
    const path = url.pathname.replace(/^\/rest\/v1\//, "").replace(/^\/auth\/v1\//, "auth/");
    this.calls.push({ method, path, params: url.searchParams, body });

    if (url.pathname.startsWith("/auth/v1/admin/users")) return this.auth(method, url, body);
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const fn = url.pathname.slice("/rest/v1/rpc/".length);
      const handler = this.rpcs.get(fn);
      const args = body ?? Object.fromEntries(url.searchParams);
      return reply(handler ? await handler(args) : null);
    }
    if (!url.pathname.startsWith("/rest/v1/")) return reply({ message: `fake-supabase: ${url.pathname} is not modelled` }, 501);

    const table = path;
    const rows = this.rows(table);
    const params = url.searchParams;
    const select = params.get("select");
    const prefer = headers.get("prefer") ?? "";
    const wantsObject = (headers.get("accept") ?? "").includes("application/vnd.pgrst.object+json");
    const representation = prefer.includes("return=representation");

    const finish = (list: Row[], status: number) => {
      let out = list;
      const order = params.get("order");
      if (order) {
        const [col, dir] = order.split(",")[0].split(".");
        out = [...out].sort((a, b) => (compare(a[col], String(b[col] ?? "")) ?? 0) * (dir === "desc" ? -1 : 1));
      }
      const offset = Number(params.get("offset") ?? 0);
      const limit = params.get("limit");
      const total = out.length;
      out = out.slice(offset, limit ? offset + Number(limit) : undefined).map((r) => project(r, select));
      const extra: Record<string, string> = prefer.includes("count=") ? { "content-range": `${total ? `0-${total - 1}` : "*"}/${total}` } : {};
      if (method === "HEAD") return new Response(null, { status: 200, headers: extra });
      if (method !== "GET" && !representation) return new Response(null, { status, headers: extra });
      if (wantsObject) {
        if (out.length !== 1) return reply({ code: "PGRST116", details: `The result contains ${out.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" }, 406);
        return reply(out[0], status, extra);
      }
      return reply(out, status, extra);
    };

    if (method === "GET" || method === "HEAD") return finish(rows.filter((r) => rowMatches(r, params)), 200);
    if (method === "PATCH") {
      const hit = rows.filter((r) => rowMatches(r, params));
      for (const r of hit) Object.assign(r, body);
      return finish(hit, 200);
    }
    if (method === "DELETE") {
      const hit = rows.filter((r) => rowMatches(r, params));
      this.tables.set(table, rows.filter((r) => !hit.includes(r)));
      return finish(hit, 200);
    }
    if (method === "POST") {
      const list = (Array.isArray(body) ? body : [body]) as Row[];
      const upsert = /resolution=(merge|ignore)-duplicates/.exec(prefer)?.[1] as "merge" | "ignore" | undefined;
      const keys = (params.get("on_conflict") ?? "").split(",").filter(Boolean);
      const conflictKeys = keys.length ? keys : this.unique.get(table) ?? (upsert ? ["id"] : []);
      const out: Row[] = [];
      for (const r of list) {
        const clash = conflictKeys.length ? rows.find((x) => conflictKeys.every((k) => x[k] !== undefined && String(x[k]) === String(r[k]))) : undefined;
        if (clash) {
          if (upsert === "merge") {
            Object.assign(clash, r);
            out.push(clash);
          } else if (!upsert) return reply({ code: "23505", message: `duplicate key value violates unique constraint on ${table}` }, 409);
          continue;
        }
        const row = { id: randomUUID(), created_at: new Date().toISOString(), ...r };
        rows.push(row);
        out.push(row);
      }
      return finish(out, 201);
    }
    return reply({ message: `fake-supabase: ${method} is not modelled` }, 501);
  };

  private auth(method: string, url: URL, body: Row | null): Response {
    const id = url.pathname.split("/admin/users/")[1];
    if (!id) {
      if (method === "GET") return reply({ users: [...this.users.values()], aud: "authenticated" });
      return reply({ code: 501, msg: "fake-supabase: creating users is not modelled" }, 501);
    }
    const user = this.users.get(decodeURIComponent(id));
    if (!user) return reply({ code: 404, error_code: "user_not_found", msg: "User not found" }, 404);
    if (method === "PUT" && body) Object.assign(user, body, { user_metadata: { ...((user.user_metadata as Row) ?? {}), ...((body.user_metadata as Row) ?? {}) } });
    if (method === "DELETE") this.users.delete(id);
    return reply(user);
  }
}
