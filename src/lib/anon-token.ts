// The anonymous visitor cookie, signed: "<uuid>.<signature>". Only the server can make one, so a cookie planted by
// someone on the same network (through a plain-http subdomain, which HSTS on www doesn't cover) is ignored instead
// of quietly becoming the visitor's identity (letting the planter read or claim the visitor's anonymous uploads).
// Web Crypto, so it works in the proxy and in route handlers alike.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let keyPromise: Promise<CryptoKey | null> | null = null;

/** The signing key, or null when no server secret is configured: then no cookie verifies (fail closed), instead of
 *  falling back to a default that anyone reading this public code could sign with. */
function key() {
  keyPromise ??= (async () => {
    const secret = process.env.IP_HASH_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) {
      console.error("[anon-token] no IP_HASH_SALT or SUPABASE_SERVICE_ROLE_KEY: anonymous visitor cookies are refused");
      return null;
    }
    return crypto.subtle.importKey("raw", new TextEncoder().encode(`unspool-anon:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  })();
  return keyPromise;
}

async function sig(uuid: string): Promise<string | null> {
  const k = await key();
  if (!k) return null;
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`anon:${uuid.toLowerCase()}`)));
  let s = "";
  for (const b of mac.subarray(0, 18)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A new signed cookie value and the id inside it. */
export async function newAnonToken(): Promise<{ id: string; value: string }> {
  const id = crypto.randomUUID();
  const s = await sig(id);
  // Unsigned (so never accepted by readAnonToken) when no secret is configured.
  return { id, value: s ? `${id}.${s}` : id };
}

/** The visitor id in a cookie value, or null when it's missing, malformed or not signed by this server. */
export async function readAnonToken(raw: string | undefined | null): Promise<string | null> {
  if (!raw) return null;
  const [id, s] = raw.split(".");
  if (!id || !s || !UUID.test(id)) return null;
  const want = await sig(id);
  if (!want || want.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ s.charCodeAt(i);
  return diff === 0 ? id.toLowerCase() : null;
}
