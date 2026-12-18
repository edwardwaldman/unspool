import type { SpoolDTO } from "@/lib/spool-types";
import type { UploadState } from "../upload/upload-store";

/** A failed reel with every attempt used: the retry route's own words (its error would still say "Tap retry"). */
export const OUT_OF_TRIES = "This reel couldn't be made. Try uploading the document again.";

/**
 * What the failure card says and offers. A failed reel's own error comes first (a stopped reel said "Something went
 * wrong." because only the upload's and the document's errors were read), and Try again is left out where the retry
 * route would only refuse it: a document failed for good with nothing planned (409), a reel out of attempts (429).
 * A file the browser still has (the upload itself failed) can always be sent again.
 */
export function failureView(spool: SpoolDTO | null, upload: Pick<UploadState, "phase" | "error"> | null, reelIndex: number, failed?: boolean) {
  const mine = spool?.reels.find((r) => r.index === reelIndex);
  const reelFailed = failed && mine?.status === "failed" ? mine : null;
  const text = upload?.error ?? (reelFailed ? (reelFailed.outOfTries ? OUT_OF_TRIES : reelFailed.error) : null) ?? spool?.error ?? "Something went wrong.";
  const resend = upload?.phase === "error";
  const final = !resend && (Boolean(reelFailed?.outOfTries) || Boolean(spool?.noRetry && spool.status === "failed"));
  return {
    text,
    /** Retrying can't help: no Try again, and the way forward is uploading. */
    final,
    /** Stopped with "Stop making reels": not an error. */
    stopped: Boolean(reelFailed?.error?.startsWith("Stopped")),
    /** The upload button's label when final. */
    upload: reelFailed ? "Upload it again" : "Upload a different file",
  };
}
