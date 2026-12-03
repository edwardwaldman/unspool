// The anonymous visitor cookie, signed: "<uuid>.<signature>". Only the server can make one, so a cookie planted by
// someone on the same network (through a plain-http subdomain, which HSTS on www doesn't cover) is ignored instead
// of quietly becoming the visitor's identity (letting the planter read or claim the visitor's anonymous uploads).
// Web Crypto, so it works in the proxy and in route handlers alike.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let keyPromise: Promise<CryptoKey> | null = null;

function key() {
  keyPromise ??= crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`unspool-anon:${process.env.IP_HASH_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || "unspool"}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return keyPromise;
}

async function sig(uuid: string) {
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await key(), new TextEncoder().encode(`anon:${uuid.toLowerCase()}`)));
  let s = "";
  for (const b of mac.subarray(0, 18)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A new signed cookie value and the id inside it. */
export async function newAnonToken(): Promise<{ id: string; value: string }> {
  const id = crypto.randomUUID();
  return { id, value: `${id}.${await sig(id)}` };
}

/** The visitor id in a cookie value, or null when it's missing, malformed or not signed by this server. */
export async function readAnonToken(raw: string | undefined | null): Promise<string | null> {
  if (!raw) return null;
  const [id, s] = raw.split(".");
  if (!id || !s || !UUID.test(id)) return null;
  const want = await sig(id);
  if (want.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ s.charCodeAt(i);
  return diff === 0 ? id.toLowerCase() : null;
}
