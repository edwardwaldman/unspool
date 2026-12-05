import { labClip, labEnabled, type LabClip } from "./synth";

export const dynamic = "force-dynamic";

/**
 * Reel lab (development only): POST { segments: [{ key, speech }], lead?, tail?, reel? } and get back an audio map
 * like the real spool sends ({ key: { url, duration, words } }), with clips made locally by ./synth.ts.
 */
export async function POST(req: Request) {
  if (!labEnabled()) return new Response("not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as { segments?: { key: string; speech: string }[]; lead?: number; tail?: number; reel?: number } | null;
  const segments = (body?.segments ?? []).filter((s) => typeof s?.key === "string" && typeof s?.speech === "string").slice(0, 40);
  const lead = Math.max(0, Math.min(2, Number(body?.lead ?? 0.22)));
  const tail = Math.max(0, Math.min(2, Number(body?.tail ?? 0.32)));
  // One reel's clips at different paths from another's (the player tells clips apart by path).
  const reel = Math.max(0, Math.min(99, Math.floor(Number(body?.reel ?? 0))));
  const audio: Record<string, LabClip> = {};
  const queue = [...segments];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        const clip = await labClip(s.speech, { lead, tail });
        audio[s.key] = { url: `/dev/reel-lab/speech/${clip.id}${reel ? `~${reel}` : ""}.wav`, duration: clip.duration, words: clip.words };
      }
    }),
  );
  return Response.json({ audio });
}
