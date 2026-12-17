// Module hooks for the test suite (scripts/tests): request-scoped stand-ins for the two Next.js modules the app's
// server code imports, so route handlers can be called as plain functions with a Request.
// - next/headers: cookies() is a jar the test fills (globalThis.__jar, a Map of name -> the value as the Cookie header
//   carries it). As in Next, get() and getAll() hand back the value decoded (decodeURIComponent) and leave out a cookie
//   whose value doesn't decode, and set() stores it encoded, as Set-Cookie sends it. headers() returns
//   globalThis.__headers (a Headers the test sets per request).
// - next/server: NextResponse.json/next/redirect build ordinary Responses; after() collects its callbacks in
//   globalThis.__afterCallbacks (the same contract as scripts/lib/ts-hooks.mjs) so a test can run or ignore them.
// Registered by scripts/lib/test-register.mjs, after ts-hooks.mjs, so these answers win for these two names.

const NEXT_HEADERS = `
const jar = () => (globalThis.__jar ??= new Map());
const nameOf = (n) => (typeof n === "object" && n ? n.name : n);
const decoded = (raw) => { try { return decodeURIComponent(raw); } catch { return undefined; } };
const read = () => [...jar()].flatMap(([name, raw]) => { const value = decoded(raw); return value === undefined ? [] : [{ name, value }]; });
export const cookies = async () => ({
  get: (n) => read().find((c) => c.name === nameOf(n)),
  getAll: () => read(),
  has: (n) => read().some((c) => c.name === nameOf(n)),
  set: (n, v) => { if (typeof n === "object" && n) jar().set(n.name, encodeURIComponent(String(n.value))); else jar().set(n, encodeURIComponent(typeof v === "string" ? v : String(v?.value ?? ""))); },
  delete: (n) => { jar().delete(nameOf(n)); },
});
export const headers = async () => (globalThis.__headers ??= new Headers());
export const draftMode = async () => ({ isEnabled: false, enable() {}, disable() {} });
`;

const NEXT_SERVER = `
export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }
export class NextResponse extends Response {
  static json(body, init) {
    const headers = new Headers(init?.headers);
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    return new NextResponse(JSON.stringify(body), { ...init, headers });
  }
  static next() { return new NextResponse(null); }
  static redirect(url, init) {
    const status = typeof init === "number" ? init : (init?.status ?? 307);
    return new NextResponse(null, { status, headers: { location: String(url) } });
  }
}
export class NextRequest extends Request {}
`;

const STUBS = { "next/headers": NEXT_HEADERS, "next/server": NEXT_SERVER };

export async function resolve(specifier, context, next) {
  if (Object.hasOwn(STUBS, specifier)) return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true };
  return next(specifier, context);
}
