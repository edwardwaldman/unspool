"use client";

import { motion } from "motion/react";
import { showAnswerLabel } from "@/lib/quiz-wait";

/**
 * Under the quiz card while it waits for an answer, with the switch quiz_wait_seconds on (src/lib/quiz-wait.ts): the
 * "Tap your answer" hint and a "Show answer" button, which shows the answer and its explanation straight away. It takes
 * the hint's place, over the explanation's panel (still invisible until the answer is in), and fades out as it comes in.
 */
export function QuizWaitBar({ hint, lang, shown, onShow }: { hint: string; lang: string; shown: boolean; onShow: () => void }) {
  return (
    <motion.div
      className={`relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 self-start ${shown ? "" : "pointer-events-none"}`}
      initial={false}
      animate={{ opacity: shown ? 1 : 0 }}
      transition={{ duration: 0.2 }}
      data-testid="quiz-wait-bar"
    >
      <span aria-hidden className="text-[14px] font-semibold text-white/60">
        👆 {hint}
      </span>
      <button
        type="button"
        tabIndex={shown ? undefined : -1}
        aria-hidden={shown ? undefined : true}
        onClick={(e) => {
          // A tap here is not a tap on the reel (that would pause it).
          e.stopPropagation();
          if (shown) onShow();
        }}
        // A 52 px hit box round the 40 px pill: the card is scaled down to fit a short phone (0.81 on an iPhone 15's
        // Safari, measured), and the box still comes out at about 44 px.
        className="relative rounded-full border border-white/25 bg-white/[0.06] px-4 py-2.5 text-[14px] font-semibold leading-5 text-white/90 transition-colors before:absolute before:-inset-[6px] before:content-[''] hover:bg-white/[0.12] active:bg-white/[0.16]"
      >
        {showAnswerLabel(lang)}
      </button>
    </motion.div>
  );
}
