import type { Assignments } from "./experiments-shared";
import type { DocumentStatus, ReelStatus } from "./db-types";
import type { ReelStyle } from "./reel-style";
import type { ReelScript } from "./schema";
import type { VideoTimeline } from "./video/types";

// Client-facing shapes returned by /api/documents/[id] and /api/feed.

/** `pending`: a streaming reel's line whose voice hasn't landed yet (duration and words are estimates until it does). */
export type SegmentAudioDTO = { url?: string; duration: number; words: number[]; pending?: boolean };

export type ReelDTO = {
  id: string;
  index: number;
  title: string;
  hook: string;
  status: ReelStatus;
  locked: boolean;
  /**
   * Paid for, but made only when the viewer gets close to it (just-in-time reels): the document is settled with this
   * reel still pending. The player asks for it (POST /api/documents/[id]/ahead) as the viewer moves.
   */
  later?: boolean;
  error?: string | null;
  /**
   * Reel 1 shown while its voice is still streaming in (pipeline flag stream_reel_one): playable (status "ready"), with
   * the lines still to come marked pending in `audio`. Not ready yet for anything else (sharing, editing, progress).
   */
  streaming?: boolean;
  script?: ReelScript;
  audio?: Record<string, SegmentAudioDTO>;
  /** A rendered MP4 of this reel, once reels are rendered as video. Like script/audio, only sent for playable reels. */
  videoUrl?: string;
  /**
   * Failed with every generation attempt used: the retry route refuses it (429 retry_limit), so the card offers no
   * Try again for it.
   */
  outOfTries?: boolean;
  /** Where each segment sits in the video, so the player can follow the video's clock (sent with videoUrl). */
  video?: VideoTimeline;
};

export type SpoolDTO = {
  id: string;
  fileName: string;
  fileType: string;
  title: string | null;
  docType: "study" | "work" | "other" | null;
  sensitive: boolean;
  status: DocumentStatus;
  error: string | null;
  unlocked: boolean;
  /** How many reels the planner chose for this document; null while it is still being planned. */
  totalReels: number | null;
  /** Reels the viewer may play right now (all when unlocked; otherwise 1 + one per hour since upload). */
  freeReels: number;
  /** Free tier: when the next free reel may be unlocked (ISO, may be in the past = ready now); else null. */
  nextFreeUnlockAt: string | null;
  pageCount: number | null;
  wordCount: number | null;
  truncated: boolean;
  createdAt: string;
  reels: ReelDTO[];
  demo?: boolean;
  /** A team's training seen by a member (not the document's owner): to watch only, so the player offers no delete,
   * edit, share link or retry (the routes behind them are the owner's, and failed for members). */
  readOnly?: boolean;
  /**
   * Failed for good before any reel was planned (a file that can't be read, a trial file over the page limit, an
   * upload that never arrived: documents.no_retry): the retry route refuses it (409), so the card offers no Try again.
   */
  noRetry?: boolean;
  /** The owner's Pro reel style, sent only to the document's own (Pro/Ultra) owner; absent = the default look. */
  style?: ReelStyle;
};

export type UsageDTO = {
  tier: "free" | "plus" | "pro" | "ultra";
  trialing: boolean;
  trialEndsAt: string | null;
  /** Signed in, free, and hasn't used the one free Plus trial. */
  trialEligible: boolean;
  /** Reel credits this billing period (weekly on paid tiers; 0 on free). */
  allowance: number;
  used: number;
  left: number;
  /** Top-up credits (never expire). */
  topup: number;
  resetsAt: string;
  freeUsedToday: number;
  freePerDay: number;
  freeIntervalMin: number;
  /** Server-side prices (env overrides applied), so client sheets never show a stale price. */
  prices: Record<"plus" | "pro" | "ultra", { cents: number; credits: number }>;
  topupCents: number;
  topupCredits: number;
  /** This account's A/B test arms (server-decided; prices above already follow price_week). */
  exp?: Assignments;
};

export type ViewerDTO = {
  signedIn: boolean;
  email: string | null;
  subscribed: boolean;
  usage?: UsageDTO | null;
  /** At least one reel of theirs is made (the "All spools" tab only shows from then on). */
  madeReel?: boolean;
};
