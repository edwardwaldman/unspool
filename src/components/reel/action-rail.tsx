"use client";

import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "../ui/toast";
import { loadSaved, toggleSaved } from "./prefs";
import { sentenceCase } from "./text";

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="flex flex-col items-center gap-1 text-white transition-transform active:scale-90"
    >
      {children}
    </button>
  );
}

/** The right rail, as in the demo reels: like, summary, share, save, more, and the audio square. */
export function ActionRail({
  reelId,
  title,
  onMore,
  onShare,
  onComments,
  playing = true,
}: {
  /** The record only turns while the reel plays (it span on a paused first frame). */
  playing?: boolean;
  reelId: string;
  title: string;
  muted?: boolean;
  onToggleMute?: () => void;
  onReplay?: () => void;
  onMore: () => void;
  /** Opens the share sheet; without it the rail shares the site link. */
  onShare?: () => void;
  /** Opens the reel's text summary. */
  onComments?: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setSaved(loadSaved().has(reelId)));
    return () => cancelAnimationFrame(id);
  }, [reelId]);

  const share = async () => {
    const url = window.location.origin;
    // The reel's name as it reads under the account ("This one: HOW VOLCANOES WORK" shouted in the friend's chat).
    const text = `Unspool turned my doc into reels. This one: ${sentenceCase(title)}`;
    try {
      if (navigator.share) await navigator.share({ title: "Unspool", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast("Link copied");
      }
    } catch {
      // share sheet dismissed
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 [text-shadow:0_1px_2px_rgba(0,0,0,.6)]" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))" }}>
      <RailButton label={liked ? "Unlike" : "Like"} onClick={() => setLiked((l) => !l)}>
        <Heart size={28} strokeWidth={1.8} fill={liked ? "#ff3040" : "none"} color={liked ? "#ff3040" : "currentColor"} />
      </RailButton>
      <RailButton label="Read the summary" onClick={onComments ?? (() => toast("Summary unavailable"))}>
        <MessageCircle size={27} strokeWidth={1.8} className="-scale-x-100" />
      </RailButton>
      <RailButton label="Share" onClick={onShare ?? share}>
        <Send size={26} strokeWidth={1.8} />
      </RailButton>
      <RailButton
        label={saved ? "Unsave" : "Save for review"}
        onClick={() => {
          const on = toggleSaved(reelId);
          setSaved(on);
          if (on) toast("Saved for review");
        }}
      >
        <Bookmark size={26} strokeWidth={1.8} fill={saved ? "currentColor" : "none"} />
      </RailButton>
      <RailButton label="More" onClick={onMore}>
        <MoreHorizontal size={24} strokeWidth={1.8} />
      </RailButton>
      {/* The "now playing" disc, spinning slowly like a record */}
      <span className={`h-9 w-9 rounded-full border-2 border-white/70 shadow-[0_2px_10px_rgba(0,0,0,.45)] ${playing ? "animate-[spin_7s_linear_infinite]" : ""}`} style={{ background: "radial-gradient(circle, #0b0f0d 0 18%, var(--thread) 19% 38%, #1d2621 39% 62%, #2c3a33 63% 100%)" }} aria-hidden />
    </div>
  );
}
