"use client";

import { useState } from "react";
import { sentenceCase } from "./text";
import { SOCIALS } from "../shell/social-links";
import { track } from "../analytics/track";

const TIKTOK = SOCIALS.find((s) => s.name === "TikTok")?.href ?? "https://www.tiktok.com/@unspoolcc";

const STOP = /^(the|and|for|of|to|a|an|in|on|at|by|with|from|into|is|are|was|be|its|it|their|your|our|my|his|her|this|that|these|those|how|what|why|when|who|which|you|we|they|vs|test|practice|notes|pdf|part|unit|chapter)$/;

/** "#apstats #studytok": a tag from the document's name, plus the study tag. */
function hashtags(doc: string) {
  // Only words that carry the topic ("Enzymes and their blockers" made "#enzymestheir", "Stress is your body's
  // reaction" made "#stressis"). Letters with accents are letters: dropping everything outside a-z broke words in
  // non-English titles ("Ľadovce" made "#adovce"). Two-letter words are joining words in most languages ("na", "la",
  // "de", "en": "Mesto na rieke" made "#mestona"), unless written in capitals (AP, AI, EU). A name in all capitals is
  // cased first the way it reads under the account, which keeps the known acronyms in capitals: "MESTO NA RIEKE"
  // still made "#mestona", and dropping every two-letter word there made "AI TOOLS FOR KIDS" "#toolskids".
  const words = sentenceCase(doc.replace(/\.[a-z0-9]{2,5}$/i, ""))
    .replace(/['’]s\b/gi, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => [...w].length > 2 || (w.length === 2 && /^\p{Lu}+$/u.test(w)))
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP.test(w));
  const tag = [...words.slice(0, 2).join("")].slice(0, 20).join("");
  return [tag && `#${tag}`, "#studytok"].filter(Boolean).join(" ");
}

/**
 * Bottom-left block, exactly as in the demo reels: the unspool account with a Follow button, a caption (the
 * reel's hook and hashtags; tap to read the summary), and the "Original audio" line.
 */
export function CaptionBlock({ title, docName, summary, sensitive, onOpenChange }: { title: string; /** Kept for callers; no longer shown (the hook is already the first line said). */ hook?: string; docName: string; summary: string; sensitive?: boolean; /** The summary was opened or closed (it grows up over the captions). */ onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [following, setFollowing] = useState(false);
  return (
    <div className="text-left text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">
      {/* The row stays inside the block's width (the mute button sits just right of it): in a narrow frame (a phone on
          its side shows a ~220 px column) it ran 50 px past it and Follow lay over the mute button. The name gives way
          first, then goes, so Follow is never cut. */}
      <div className="flex min-w-0 items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- the small static app icon */}
        <img src="/apple-touch-icon-180.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full ring-2 ring-white/90" />
        <span className="min-w-0 truncate text-[14px] font-semibold @max-[300px]:hidden">unspool.cc</span>
        {/* Follow opens Unspool's TikTok (a new tab, so the reel stays where it was) */}
        <a
          href={TIKTOK}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.stopPropagation();
            setFollowing(true);
            track("follow_tiktok");
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="shrink-0 whitespace-nowrap rounded-full border border-white/80 px-3 py-[3px] text-[13px] font-semibold"
          data-no-loader
        >
          {following ? "Following" : "Follow"}
        </a>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
          onOpenChange?.(!open);
        }}
        // The clamp sits on a span inside: on the <button> itself (display -webkit-box) browsers ignored it, so a long
        // title and its hashtags ran to three lines and pushed the account row up into the captions (Dec 2026).
        className="mt-1.5 block w-full text-left text-[14px] leading-snug"
        data-testid="reel-caption"
      >
        <span className={open ? "block" : "line-clamp-1"}>
        {open ? (
          <>
            <span className="font-semibold">{sentenceCase(title)}.</span> {summary}
            {sensitive && <span className="mt-1 block text-[12px] text-white/60">A summary, not legal or financial advice</span>}
          </>
        ) : (
          <>
            {/* The reel's name (the hook is already the first thing said and shown; repeating it here on every
                screen read as filler). Tap for the summary. A comma, not a middle dot (none anywhere in the app). */}
            <span className="font-semibold">{sentenceCase(title)}</span><span className="text-white/70">, tap for the summary</span> {hashtags(docName)}
          </>
        )}
        </span>
      </button>

    </div>
  );
}
