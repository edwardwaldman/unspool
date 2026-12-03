/**
 * The network an address belongs to, for per-network limits. IPv4 as it is; IPv6 cut to its /56, because one
 * connection is handed a whole block and could otherwise rotate through billions of addresses to dodge every limit.
 */
export function networkOf(ip: string) {
  if (!ip.includes(":")) return ip;
  const addr = ip.replace(/^\[|\](:\d+)?$/g, "").split("%")[0].toLowerCase();
  if (addr.includes(".")) return addr; // IPv4-mapped (::ffff:1.2.3.4) stays specific
  const [head, tail = ""] = addr.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = addr.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  // /56, not /64: a single customer or server is commonly given a /56 (or more), so per-/64 limits could be dodged
  // by stepping through 256 networks. The first three groups whole, the fourth to its top byte.
  const g = full.slice(0, 4).map((x) => (x || "0").padStart(4, "0").toLowerCase());
  return `${g[0]}:${g[1]}:${g[2]}:${g[3].slice(0, 2)}00::/56`;
}
