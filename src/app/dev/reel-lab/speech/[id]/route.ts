import { labEnabled, labWav } from "../synth";

export const dynamic = "force-dynamic";

/** Reel lab (development only): one locally made clip, /dev/reel-lab/speech/<id>[~<reel>].wav. */
export async function GET(_req: Request, ctx: RouteContext<"/dev/reel-lab/speech/[id]">) {
  if (!labEnabled()) return new Response("not found", { status: 404 });
  const { id } = await ctx.params;
  const file = await labWav(id.replace(/\.wav$/, "").replace(/~\d+$/, ""));
  if (!file) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store", "Content-Length": String(file.length) } });
}
