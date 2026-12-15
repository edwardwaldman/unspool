// Opens the connection to a service shortly before reel 1 needs it, so its first real request doesn't pay for the
// connection (DNS, TCP and TLS) on reel 1's path: measured Dec 13, a cold request to the writer's API took 186 ms
// against 38 ms on an open connection, and the voice's 132 ms against 34 ms. A HEAD with no key: nothing is read,
// sent, billed or logged by the service (both answer 405). The Anthropic SDK and the voice calls use the global fetch,
// so they share the connection pool this opens. Never throws, never waited on.

const WARM_FOR_MS = 3000;
const warmedAt = new Map<string, number>();

/** Open a connection to `origin` (at most once every few seconds per origin). */
export function warmOrigin(origin: string): void {
  const now = Date.now();
  if (now - (warmedAt.get(origin) ?? 0) < WARM_FOR_MS) return;
  warmedAt.set(origin, now);
  void fetch(`${origin}/v1/models`, { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(() => undefined);
}

export const warmWriter = () => warmOrigin("https://api.anthropic.com");
export const warmVoice = () => warmOrigin("https://api.elevenlabs.io");

/**
 * The voice's connection, opened `afterMs` from now: reel 1's voice starts a few seconds after its writer does, and an
 * idle connection is closed after about 4 s, so it's opened when the voice is about to need it.
 */
export function warmVoiceSoon(afterMs: number): void {
  const t = setTimeout(warmVoice, afterMs);
  (t as { unref?: () => void }).unref?.();
}
