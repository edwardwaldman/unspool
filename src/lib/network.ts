/**
 * The network an address belongs to, for per-network limits. IPv4 as it is; IPv6 cut to its /64, because one
 * connection is handed a whole /64 and could otherwise rotate through billions of addresses to dodge every limit.
 */
export function networkOf(ip: string) {
  if (!ip.includes(":")) return ip;
  const addr = ip.replace(/^\[|\](:\d+)?$/g, "").split("%")[0].toLowerCase();
  if (addr.includes(".")) return addr; // IPv4-mapped (::ffff:1.2.3.4) stays specific
  const [head, tail = ""] = addr.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = addr.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return `${full.slice(0, 4).map((x) => (x || "0").replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
