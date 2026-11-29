import { error, json } from "@/lib/http";
import { secretMatches } from "@/lib/jobs";
import { getViewer } from "@/lib/viewer";
import { repairVoiceless } from "@/lib/voice-repair";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Add voiceovers to reels that were saved silent. The owner (signed in) or the cron secret can run it. */
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  const cron = Boolean(secret && secretMatches(req.headers.get("authorization"), `Bearer ${secret}`));
  if (!cron) {
    const viewer = await getViewer();
    if (!viewer.isOwner) return error(401, "unauthorized");
  }
  return json(await repairVoiceless(cron ? 30 : 15));
}

export const GET = run;
export const POST = run;
