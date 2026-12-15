"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { track } from "../analytics/track";
import { openAuth } from "../auth/auth-store";
import { getSessionUser, useSessionUser } from "../auth/use-session";
import { toast } from "../ui/toast";
import { sweepStash, RESUME_PARAM, takeStashedFile } from "./file-stash";
import { isHeic, shrinkImage } from "./shrink-image";
import { beginLaunch, endLaunch, holdFile, isPromptFile, startPrompt, startUpload, validateFile, warmUploads } from "./upload-store";

/**
 * Upload a file and jump straight into its feed. The file always comes first. Signed-out visitors get one
 * preview document without an account: it unspools, they see the first frame of reel 1, and any tap asks
 * them to sign up (SpoolFeed). If the server won't allow a preview, the file is held in memory while the
 * sign-up popup opens, and it starts uploading the moment they're in.
 */
/** What became of an upload: its feed opened, it joined the queue, the sign-up card opened, or it failed (said in a toast). */
export type UploadOutcome = "started" | "queued" | "signup" | "error" | "invalid";

export function useUploader() {
  const router = useRouter();
  // The upload routes warmed as someone starts choosing a file or typing a topic (warmUploads): the first tap, key or
  // focus on a page with an uploader, then again after a while.
  useEffect(() => {
    const warm = () => warmUploads();
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("pointerdown", warm, opts);
    window.addEventListener("keydown", warm, opts);
    window.addEventListener("focusin", warm, opts);
    return () => {
      window.removeEventListener("pointerdown", warm, opts);
      window.removeEventListener("keydown", warm, opts);
      window.removeEventListener("focusin", warm, opts);
    };
  }, []);
  return useCallback(
    async (picked: File) => {
      // An iPhone HEIC photo the browser can decode (Safari) is turned into a JPEG first, so it's accepted; one it
      // can't decode stays HEIC and is turned down as before.
      const file = isHeic(picked.name, picked.type) ? await shrinkImage(picked) : picked;
      const typed = isPromptFile(file);
      const invalid = typed ? null : validateFile(file);
      if (invalid) {
        toast(invalid, 4000);
        return "invalid" as UploadOutcome;
      }

      const gate = (reason?: string) => {
        holdFile(file);
        openAuth("signup", {
          reason,
          onDone: () => {
            holdFile(null);
            void run();
          },
        });
      };
      const run = async (): Promise<UploadOutcome> => {
        track("upload_started", file.name.split(".").pop());
        // The instant card in the middle of the screen; the feed ends it when it mounts (the real loading screen).
        const photo = /\.(png|jpe?g|webp|heic)$/i.test(file.name);
        const title = typed ? (await file.text()).trim().replace(/\s+/g, " ").slice(0, 60) : file.name;
        const launch = () => beginLaunch(title, typed ? "topic" : photo ? "photo" : "file");
        // Signed out, the server may say no (out of free tries) and ask for an account: the card waits for its yes, so
        // "Searching the web" never shows before the sign-up card. The send button spins meanwhile.
        const signedIn = Boolean(getSessionUser());
        if (signedIn) launch();
        let feedOpened = false;
        const opened = (id: string) => {
          feedOpened = true;
          track("upload_done");
          if (!signedIn) launch();
          router.push(`/s/${id}`);
        };
        const result = typed ? await startPrompt(await file.text(), opened) : await startUpload(file, opened);
        // Went somewhere other than its feed (sign-up, the queue, an error): the card goes now.
        if (result.queued || result.code || result.error) endLaunch(true);
        if (result.queued) {
          // Free account past its free document: it's in the queue on the Studio, with the countdown to its turn.
          // ?queued=1 opens the "Added to your queue" pop-up there (QueuedNotice), with Skip the wait.
          track("upload_queued");
          router.push("/?queued=1");
          router.refresh();
          return "queued";
        }
        if (result.code === "auth") {
          gate(result.error && result.error !== "Create a free account to unspool your document." ? result.error : undefined);
          return "signup";
        }
        if (result.error && (result.code === "limit" || result.code === "free_used")) {
          toast(result.error, 4500);
          router.push("/pricing");
          return "error";
        }
        if (result.error === "Upload failed." || result.error === "start failed") {
          // The feed shows these with a retry button; with no feed open (a queued upload) say it here, or nothing
          // at all was shown and the upload just vanished.
          if (!feedOpened) toast(result.error === "Upload failed." ? "Upload failed. Check your connection and try again." : "Couldn't start unspooling. Try again.", 4500);
          return feedOpened ? "started" : "error";
        }
        if (result.error) {
          toast(result.error, 4000);
          return "error";
        }
        return "started";
      };

      // Signed out too: the first document is made without an account, so they see its first reel before
      // signing up (the server says "auth" when a preview isn't allowed, and then the sign-up gate opens first).
      return run();
    },
    [router],
  );
}

/**
 * Back from Google sign-in (`/?resume=1`), or any page load while a parked file is waiting: once we know
 * who's here, take the file out of IndexedDB and carry on. Signed in → upload it and open its loading
 * page. Signed out with the resume flag (the sign-in didn't stick) → reopen the sign-up gate with it.
 */
export function ResumeStashedUpload() {
  const user = useSessionUser();
  const upload = useUploader();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || user === null) return;
    const url = new URL(window.location.href);
    const flagged = url.searchParams.has(RESUME_PARAM);
    if (!user && !flagged) return;
    done.current = true;
    if (flagged) {
      url.searchParams.delete(RESUME_PARAM);
      window.history.replaceState(window.history.state, "", url);
    }
    const code = url.searchParams.get(RESUME_PARAM);
    void sweepStash();
    void takeStashedFile(code).then((got) => {
      if (!got) return;
      // Only the sign-in that parked it uploads it straight away. Any other way back (a later sign-in on this
      // browser, maybe by someone else) asks first: it used to go into whichever account signed in next.
      if (got.sure || window.confirm(`Upload "${got.file.name}" to this account? It was picked before signing in.`)) void upload(got.file);
    });
  }, [user, upload]);
  return null;
}

export const FILE_ACCEPT = ".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp";
