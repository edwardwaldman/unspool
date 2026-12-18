"use client";

import { Check, Flame, RotateCcw, Share2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { ReelDTO, SpoolDTO } from "@/lib/spool-types";
import { track } from "../analytics/track";
import { QuizCard } from "../reel/visuals";
import type { QuizState } from "../reel/use-playback";
import { toast } from "../ui/toast";
import type { Score } from "./card-text";
import { missedReels, readLog, scoreOf } from "./quiz-log";
import { whyLine } from "./quiz-why";
import { canShareFile, prepareCard, shareCard, type PreparedCard } from "./share-card";
import { markStudyDay, useAccountStreak } from "./study-day";
import type { Switches } from "./switches";

/** The last reel of a document the viewer owns or studies (not a shared link's single reel, not the landing loop). */
export function isDocumentEnd(spool: SpoolDTO, reel: ReelDTO) {
  return Boolean(spool.totalReels) && reel.index >= (spool.totalReels ?? Infinity) && !spool.id.startsWith("share-");
}

type Mode = "summary" | "review" | "share";

/**
 * Over the last reel once it has ended (switches quiz_review / share_card): the quiz score, the questions missed in
 * this document asked again (with their "Why" when quiz_why is on), and "Share what you learned". Done closes it.
 */
export function DocumentEnd({ spool, switches, onClose }: { spool: SpoolDTO; switches: Switches; onClose: () => void }) {
  // Read once, as the document ends: the reels' quiz results from this tab.
  const [results] = useState(() => readLog()[spool.id]);
  const score = useMemo((): Score | null => {
    const t = scoreOf(results);
    return t.of ? t : null;
  }, [results]);
  const missed = useMemo(() => (switches.quizReview ? missedReels(results, spool.reels) : []), [switches.quizReview, results, spool.reels]);
  const streak = useAccountStreak(switches.streak);
  // A shared reel page is never the end of a document, and a sensitive document (contracts, health) is never pushed
  // to be shared: there the card offers only the review.
  const canShare = switches.shareCard && !spool.sensitive && (spool.demo || /^[0-9a-f-]{36}$/i.test(spool.id));
  const first = spool.reels.find((r) => r.index === 1 && !r.locked && r.status === "ready");
  const [mode, setMode] = useState<Mode>("summary");
  const [reviewed, setReviewed] = useState({ at: 0, right: 0 });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 z-[35] flex flex-col items-center justify-center bg-[#08110e]/95 px-4 text-white"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="End of the document"
      data-no-press
      data-testid="document-end"
    >
      {mode === "summary" && (
        <div className="w-full max-w-[380px] text-center">
          <div className="font-hook text-[13px] font-extrabold uppercase tracking-[0.1em] text-thread">End of the document</div>
          <h2 className="mt-2 font-hook text-[30px] font-extrabold leading-[1.05] tracking-[-0.02em] [text-wrap:balance]">You made it to the end</h2>
          {score && (
            <p className="mt-4 text-[17px] font-semibold text-white/90" data-testid="document-end-score">
              <Check size={17} strokeWidth={3} className="mr-1 inline align-[-3px] text-sage" aria-hidden />
              {score.right} of {score.of} quiz {score.of === 1 ? "question" : "questions"} right
            </p>
          )}
          {streak && streak.days > 0 && (
            <p className="mt-2 text-[15px] text-white/80" data-testid="document-end-streak">
              <Flame size={15} strokeWidth={2.2} className="mr-1 inline align-[-2px] fill-[#ff8b3d] text-[#ff8b3d]" aria-hidden />
              {streak.days}-day streak{streak.today ? "" : ". Today counts once a reel or quiz is done"}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2.5">
            {missed.length > 0 && (
              <button type="button" onClick={() => setMode("review")} className="flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-thread px-5 text-[16px] font-semibold text-[#08110e]" data-testid="review-start">
                <RotateCcw size={17} strokeWidth={2.4} aria-hidden />
                Try the {missed.length === 1 ? "question" : `${missed.length} questions`} you missed
              </button>
            )}
            {switches.quizReview && score && missed.length === 0 && (
              <p className="text-[14.5px] text-white/75" data-testid="review-none">
                {score.right === score.of ? "No questions missed. Nothing to review." : "The questions you missed aren't playable here any more."}
              </p>
            )}
            {canShare && first && (
              <button
                type="button"
                onClick={() => setMode("share")}
                className={`flex min-h-[50px] items-center justify-center gap-2 rounded-full px-5 text-[16px] font-semibold ${missed.length ? "border border-white/25 text-white" : "bg-thread text-[#08110e]"}`}
                data-testid="share-learned"
              >
                <Share2 size={17} strokeWidth={2.2} aria-hidden />
                Share what you learned
              </button>
            )}
            <button type="button" onClick={onClose} className="min-h-[44px] text-[14.5px] font-semibold text-white/70 underline-offset-4 hover:underline" data-testid="document-end-done">
              Done
            </button>
          </div>
        </div>
      )}
      {mode === "review" && (
        <Review
          reels={missed}
          teach={switches.quizWhy}
          streak={switches.streak}
          onAnswered={(right) => setReviewed((r) => ({ at: r.at + 1, right: r.right + (right ? 1 : 0) }))}
          onDone={() => {
            if (reviewed.at) toast(`${reviewed.right} of ${reviewed.at} right this time`);
            setMode("summary");
          }}
        />
      )}
      {mode === "share" && first && <ShareStep reelId={first.id} demo={Boolean(spool.demo)} score={score} onBack={() => setMode("summary")} />}
    </motion.div>
  );
}

/** The missed questions, one at a time, in the reel's own quiz card (no countdown). */
function Review({ reels, teach, streak, onAnswered, onDone }: { reels: ReelDTO[]; teach: boolean; streak: boolean; onAnswered: (right: boolean) => void; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const [state, setState] = useState<QuizState>({ selected: null, revealed: false, waiting: false });
  const reel = reels[at];
  const script = reel?.script;
  const why = useMemo(() => (teach && script ? whyLine(script.quiz, script.beats) : undefined), [teach, script]);
  if (!script) return null;
  const last = at >= reels.length - 1;
  return (
    <div className="flex w-full max-w-[440px] flex-col items-stretch" data-testid="review">
      <div className="mb-2 text-center font-hook text-[13px] font-extrabold uppercase tracking-[0.1em] text-thread">
        Review {at + 1} of {reels.length} · reel {reel.index}
      </div>
      <div className="h-[min(560px,64cqh)]">
        <QuizCard
          key={reel.id}
          quiz={script.quiz}
          state={state}
          waitLeft={1}
          teach={why}
          onAnswer={(i) => {
            if (state.revealed) return;
            setState({ selected: i, revealed: true, waiting: false });
            onAnswered(i === script.quiz.answer);
            // Answering again is studying too (only with the streak on; it ignores a second mark the same day).
            if (streak) markStudyDay();
          }}
        />
      </div>
      <button
        type="button"
        disabled={!state.revealed}
        onClick={() => {
          if (last) return onDone();
          setAt(at + 1);
          setState({ selected: null, revealed: false, waiting: false });
        }}
        className="mt-3 min-h-[48px] rounded-full bg-thread px-5 text-[16px] font-semibold text-[#08110e] transition-opacity disabled:opacity-40"
        data-testid="review-next"
      >
        {last ? "Done" : "Next question"}
      </button>
      <button type="button" onClick={onDone} className="mt-1 min-h-[44px] text-[14.5px] font-semibold text-white/70" data-testid="review-back">
        Back
      </button>
    </div>
  );
}

/** The card for reel 1 (made, then shown) with Share, Copy link and Save image. */
function ShareStep({ reelId, demo, score, onBack }: { reelId: string; demo: boolean; score: Score | null; onBack: () => void }) {
  const [card, setCard] = useState<PreparedCard | null | "loading">("loading");
  useEffect(() => {
    let live = true;
    track("share_opened", "end card");
    prepareCard(reelId, score, demo).then(
      (c) => live && setCard(c),
      () => live && setCard(null),
    );
    return () => {
      live = false;
    };
  }, [reelId, score, demo]);
  useEffect(() => () => void (card && card !== "loading" && card.image && URL.revokeObjectURL(card.image)), [card]);
  return (
    <div className="flex w-full max-w-[360px] flex-col items-center text-center" data-testid="share-step">
      <div className="font-hook text-[13px] font-extrabold uppercase tracking-[0.1em] text-thread">Share what you learned</div>
      {card === "loading" ? (
        <div className="shimmer mt-4 aspect-[4/5] w-[62%] rounded-[14px]" aria-label="Making your card" />
      ) : card ? (
        <>
          {card.image ? (
            // A blob: picture of the card drawn by /r/<slug>/card; next/image can't take it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.image} alt="Your card: the reel's title and your quiz score" className="mt-4 aspect-[4/5] w-[62%] rounded-[14px] border border-white/15 object-cover" data-testid="share-card-image" />
          ) : null}
          <p className="mt-3 text-[13px] leading-snug text-white/70">Anyone with the link can watch reel 1. Not the rest of the document, and not your file.</p>
          <div className="mt-4 flex w-full flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                const r = await shareCard(card, score);
                if (r === "shared") track("share_native", "end card");
                else if (r === "copied") {
                  track("share_copied", "end card");
                  toast("Link copied");
                } else if (r === "failed") toast("Couldn't share. Copy the link instead.");
              }}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-thread px-5 text-[16px] font-semibold text-[#08110e]"
              data-testid="share-card-go"
            >
              <Share2 size={17} strokeWidth={2.2} aria-hidden />
              {canShareFile(card) ? "Share the card" : "Share the link"}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(card.url);
                    track("share_copied", "end card");
                    toast("Link copied");
                  } catch {
                    toast(card.url, 6000);
                  }
                }}
                className="min-h-[46px] rounded-full border border-white/25 text-[14.5px] font-semibold"
              >
                Copy link
              </button>
              {card.image ? (
                <a href={card.image} download="unspool-what-i-learned.png" className="flex min-h-[46px] items-center justify-center rounded-full border border-white/25 text-[14.5px] font-semibold">
                  Save image
                </a>
              ) : (
                <span />
              )}
            </div>
          </div>
        </>
      ) : (
        <p className="mt-4 text-[14.5px] text-white/80">Only the document&apos;s owner can share its reels. Try again later if you are.</p>
      )}
      <button type="button" onClick={onBack} className="mt-3 min-h-[44px] text-[14.5px] font-semibold text-white/70">
        Back
      </button>
    </div>
  );
}
