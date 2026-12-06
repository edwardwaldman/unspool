import { after } from "next/server";
import { error, json } from "@/lib/http";
import { isJobRequest, secretMatches } from "@/lib/jobs";
import { getViewer } from "@/lib/viewer";
import { repairVoiceless } from "@/lib/voice-repair";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Repair work per run: started reels must finish (and save) inside the route's 300 s. */
const BUDGET_MS = 250_000;

const isCron = (req: Request) => {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && secretMatches(req.headers.get("authorization"), `Bearer ${secret}`));
};

/** The scheduled run (cron secret only). A GET that spends money must not run for a signed-in owner's browser: any
 * page could send the owner to this URL (top-level GETs carry the session and skip the proxy's origin check). */
export async function GET(req: Request) {
  if (!isCron(req)) return error(401, "unauthorized");
  return json(await repairVoiceless(40, BUDGET_MS));
}

/** Add voiceovers to reels that were saved without all of theirs: a repair job (queued when the voice works again
 * after reels were saved short of it), the cron secret, or the owner from the owner panel (a POST, so the proxy's
 * same-origin check applies). */
export async function POST(req: Request) {
  if (isJobRequest(req)) {
    after(() => repairVoiceless(40, BUDGET_MS).then((r) => console.info("[revoice] job", r)));
    return new Response(null, { status: 202 });
  }
  const cron = isCron(req);
  if (!cron) {
    const viewer = await getViewer();
    if (!viewer.isOwner) return error(401, "unauthorized");
  }
  return json(await repairVoiceless(cron ? 40 : 20, BUDGET_MS));
}
