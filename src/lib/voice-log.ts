import { after } from "next/server";
import { pipelineFlags } from "./settings";
import { adminClient } from "./supabase/admin";
import { effectiveSource, missingColumn, voiceTimingRow, withoutUsageColumns, type VoiceLog, type VoiceRequestReport } from "./voice-usage";

// Saves one public.pipeline_timings row per paid voice request (src/lib/voice-usage.ts builds it), so the voice bill
// can be matched to reels, pre-voices, repairs, health checks and tests. Best effort, like the pipeline's own timings:
// never awaited by the voice, never throws, off when the pipeline flag durable_timings is false.

/** Whether a document is an owner test-mode one, looked up once per document per instance. */
const testDocs = new Map<string, Promise<boolean>>();
function isTestDocument(documentId: string | null | undefined): Promise<boolean> {
  if (!documentId) return Promise.resolve(false);
  let hit = testDocs.get(documentId);
  if (!hit) {
    hit = Promise.resolve(
      adminClient()
        .from("documents")
        .select("test_mode")
        .eq("id", documentId)
        .maybeSingle<{ test_mode: boolean | null }>(),
    )
      .then(({ data }) => data?.test_mode === true)
      .catch(() => false);
    // A long-running instance sees many documents: keep the map small.
    if (testDocs.size > 500) testDocs.clear();
    testDocs.set(documentId, hit);
  }
  return hit;
}

let warned = false;
/** Set after the first insert that failed for want of the migration's columns: later rows go without them. */
let noUsageColumns = false;

/** Save one voice request's row in the background. */
export function logVoiceRequest(report: VoiceRequestReport, log: VoiceLog | undefined) {
  console.info(`[tts] ${report.provider} ${report.model} ${report.kind}: ${report.characters} chars, cost ${report.billed ?? "?"}, ${Math.round(report.ms)}ms, ${report.ok ? "ok" : `failed (${report.status})`}${log?.source ? ` src=${log.source}` : ""}`);
  const save = (async () => {
    if ((await pipelineFlags()).durable_timings === false) return;
    const source = effectiveSource(log, process.env.TTS_SOURCE, await isTestDocument(log?.documentId));
    const row = voiceTimingRow(report, source, log);
    const db = adminClient();
    let { error } = await db.from("pipeline_timings").insert(noUsageColumns ? withoutUsageColumns(row) : row);
    if (error && !noUsageColumns && missingColumn(error.message)) {
      // Before migration 20261208120000_voice_usage: the note still says the source and the counts.
      noUsageColumns = true;
      ({ error } = await db.from("pipeline_timings").insert(withoutUsageColumns(row)));
    }
    if (error && !warned) {
      warned = true;
      console.warn("[tts] voice request not saved (table missing?):", error.message);
    }
  })().catch(() => undefined);
  // Inside a request (every job route), the platform keeps the function alive until the row is written; outside one
  // (a script) `after` throws and the write just carries on.
  try {
    after(() => save);
  } catch {
    // not in a request scope
  }
}
