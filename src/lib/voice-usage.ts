// One row per paid voice request (ElevenLabs, and the Inworld standby), so voice spend can be traced to what asked for
// it: a reel, reel 1 voiced ahead, a repair of a silent reel, the voice health check, or a test. Saved to
// public.pipeline_timings by src/lib/voice-log.ts; the row is built here.
// Self-contained (no imports) so the plain-node test (scripts/voice-usage-test.mts) can run it.

export const VOICE_SOURCES = ["reel", "prevoice", "repair", "health", "test"] as const;
/**
 * What a voice request was for: `reel` (a reel's voice, the default), `prevoice` (reel 1 voiced ahead with its
 * written-ahead script), `repair` (a silent reel voiced again), `health` (the voice check before an alert) or `test`
 * (scripts, experiments, and any of the above for an owner test-mode document).
 */
export type VoiceSource = (typeof VOICE_SOURCES)[number];

/** Who asked for a voice request: passed by callers of synthesize / synthesizeReel, and saved with each request. */
export type VoiceLog = { source?: VoiceSource; documentId?: string | null; reelId?: string | null };

/** `value` when it names a source, otherwise `fallback`. */
export function voiceSource(value: unknown, fallback: VoiceSource = "reel"): VoiceSource {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return (VOICE_SOURCES as readonly string[]).includes(v) ? (v as VoiceSource) : fallback;
}

/**
 * The source a request is saved under. A caller's own source wins; otherwise TTS_SOURCE (so a script can run with
 * TTS_SOURCE=test), otherwise "reel". Anything made for an owner test-mode document is "test", whatever the caller
 * said, except the health check (which isn't for any document).
 */
export function effectiveSource(log: VoiceLog | undefined, envDefault: string | undefined, testDocument: boolean): VoiceSource {
  const base = log?.source ? voiceSource(log.source) : voiceSource(envDefault);
  return testDocument && base !== "health" ? "test" : base;
}

/** ElevenLabs' `character-cost` response header as a whole number, or null when missing or not a number. */
export function characterCost(header: string | null | undefined): number | null {
  if (header === null || header === undefined) return null;
  const n = Number(String(header).trim());
  return String(header).trim() !== "" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export type VoiceRequestReport = {
  provider: "elevenlabs" | "inworld";
  /** The provider's model id (eleven_v4, inworld-tts-2...). */
  model: string;
  /** A whole reel read in one take, one line, or the health check's line. */
  kind: "take" | "line";
  /** Characters sent (the text only, not the neighbouring lines passed as context). */
  characters: number;
  /** What the provider says it charged (ElevenLabs: the character-cost header; Inworld: processed characters). */
  billed: number | null;
  /** How long the request took. */
  ms: number;
  ok: boolean;
  /** HTTP status, or 0 for a timeout / dropped connection. */
  status: number;
  /** Length of the audio that came back, in seconds. */
  audioSeconds?: number | null;
  /** Read through the streaming endpoint (pipeline flag stream_reel_one). */
  stream?: boolean;
};

/** The columns migration 20261208120000_voice_usage adds; a row is saved without them until it's applied. */
export const USAGE_COLUMNS = ["source", "characters", "character_cost"] as const;

/**
 * The pipeline_timings row for one voice request: stage "tts_request", the model, the request's time, whether it
 * worked, and the source and character counts both in their own columns and in the note (so they're kept even before
 * the migration adds the columns). Counts and names only: never the text.
 */
export function voiceTimingRow(r: VoiceRequestReport, source: VoiceSource, log: VoiceLog | undefined) {
  const note = [
    `src=${source}`,
    `provider=${r.provider}`,
    `kind=${r.kind}`,
    `chars=${r.characters}`,
    `cost=${r.billed ?? "?"}`,
    `status=${r.status}`,
    ...(r.audioSeconds ? [`audio=${r.audioSeconds.toFixed(1)}s`] : []),
    ...(r.stream ? ["stream=1"] : []),
  ].join(" ");
  return {
    document_id: log?.documentId || null,
    reel_id: log?.reelId || null,
    stage: "tts_request",
    ms: Math.max(0, Math.round(r.ms)),
    note,
    model: r.model.slice(0, 80),
    tries: 1,
    ok: r.ok,
    source,
    characters: Math.max(0, Math.round(r.characters)),
    character_cost: r.billed,
  };
}

/** The row without the migration's columns (the note still carries them). */
export function withoutUsageColumns<T extends Record<string, unknown>>(row: T): Omit<T, (typeof USAGE_COLUMNS)[number]> {
  const copy: Record<string, unknown> = { ...row };
  for (const c of USAGE_COLUMNS) delete copy[c];
  return copy as Omit<T, (typeof USAGE_COLUMNS)[number]>;
}

/** A PostgREST / Postgres error about a column the table doesn't have yet (before the migration). */
export const missingColumn = (message: string | undefined) => /column|schema cache|PGRST204|42703/i.test(message ?? "");
