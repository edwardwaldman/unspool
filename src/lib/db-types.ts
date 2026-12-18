import type { AudioMap, ReelScript } from "./schema";
import type { VideoTimeline } from "./video/types";

export type DocumentStatus = "uploading" | "uploaded" | "extracting" | "planning" | "scripting" | "ready" | "failed" | "queued";
export type ReelStatus = "pending" | "generating" | "ready" | "failed";

export type DocumentRow = {
  id: string;
  user_id: string | null;
  anon_token: string | null;
  ip_hash: string | null;
  file_name: string;
  file_path: string | null;
  file_type: string | null;
  file_size: number | null;
  page_count: number | null;
  word_count: number | null;
  truncated: boolean;
  title: string | null;
  /** How many reels the planner chose for this document (null until planned). */
  reel_count: number | null;
  doc_type: "study" | "work" | "other" | null;
  sensitive: boolean;
  /** Main language of the document (or the one it asks for), named by the planner. Null if planned before it existed. */
  language?: string | null;
  status: DocumentStatus;
  error: string | null;
  unlocked: boolean;
  /** Reels 1..credit_reels are paid for (credits or free drip) and may generate/play. Null until planned. */
  credit_reels: number | null;
  /** When the last free-drip reel was unlocked (the free-reel timer runs from here). */
  free_unlocked_at: string | null;
  priority: boolean;
  long_reels: boolean;
  watermark: boolean;
  /** Owner test mode: only the reels funded so far are made, one more each time the owner asks. */
  test_mode?: boolean;
  /** Waiting in the free upload queue (src/lib/queue.ts). */
  queued?: boolean;
  /** Failed in a way retrying can't fix (unreadable file, content rules, upload never arrived): /retry refuses it. */
  no_retry?: boolean;
  /** Times processing (read + plan) has started: capped, so a document that keeps dying can't be re-read forever. */
  process_attempts?: number;
  extracted_text: string | null;
  created_at: string;
  updated_at: string;
};

export type ReelRow = {
  id: string;
  document_id: string;
  index: number;
  title: string;
  hook: string;
  section: string | null;
  script_json: ReelScript | null;
  audio_paths: AudioMap | null;
  /** Rendered MP4 in the private `videos` bucket, plus the timeline the player syncs to. Null = animated player. */
  video_path: string | null;
  video_meta: VideoTimeline | null;
  status: ReelStatus;
  error: string | null;
  /** The raw error, server-only. A transient failure's count leads it ("transient 3: ...", see pipeline.ts TRANSIENT_FREE). */
  error_detail?: string | null;
  attempts: number;
  /** The owner's pending change request while an edited reel regenerates (null otherwise). */
  edit_request?: string | null;
  started_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Columns safe to load for listing (excludes the large extracted_text). */
export const DOCUMENT_COLUMNS =
  "id,user_id,anon_token,ip_hash,file_name,file_path,file_type,file_size,page_count,word_count,truncated,title,reel_count,doc_type,sensitive,status,error,unlocked,credit_reels,free_unlocked_at,priority,long_reels,watermark,test_mode,queued,no_retry,process_attempts,created_at,updated_at";
