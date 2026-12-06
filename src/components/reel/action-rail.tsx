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
      // The icons are 24-28 px with 20 px between them: a 44 px hit box round each (the gaps included), so a thumb that
      // lands a little wide still presses the button instead of pausing the reel behind it. Only the icon shrinks on a
      // press: the whole button shrinking pulled its hit box off a finger near its edge, and the tap went to the reel.
      className="relative flex flex-col items-center gap-1 text-white before:absolute before:-inset-x-[10px] before:-inset-y-[11px] before:content-[''] [&>*]:transition-transform active:[&>*]:scale-90"
      data-no-press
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
  liked: likedProp,
  onLike,
}: {
  /** Liked, when the reel keeps it (a double tap on the reel likes it too); otherwise the rail keeps its own. */
  liked?: boolean;
  onLike?: (liked: boolean) => void;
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
  const [ownLiked, setOwnLiked] = useState(false);
  const liked = likedProp ?? ownLiked;
  const toggleLike = () => {
    if (onLike) onLike(!liked);
    else setOwnLiked(!liked);
  };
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
    // A short frame (a phone on its side) packs the buttons closer and drops the disc, so the top one stays under the tabs.
    <div className="flex flex-col items-center gap-5 [text-shadow:0_1px_2px_rgba(0,0,0,.6)] [@container_(max-height:520px)]:gap-2.5" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))" }}>
      <RailButton label={liked ? "Unlike" : "Like"} onClick={toggleLike}>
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
          // One toast that follows the last tap: tapped fast it stacked "Saved" five times over a reel left unsaved.
          toast(on ? "Saved for review" : "Removed from saved", 2000, { slot: "save" });
        }}
      >
        <Bookmark size={26} strokeWidth={1.8} fill={saved ? "currentColor" : "none"} />
      </RailButton>
      <RailButton label="More" onClick={onMore}>
        <MoreHorizontal size={24} strokeWidth={1.8} />
      </RailButton>
      {/* The "now playing" disc, spinning slowly like a record */}
      <span className={`h-9 w-9 rounded-full [@container_(max-height:520px)]:hidden border-2 border-white/70 shadow-[0_2px_10px_rgba(0,0,0,.45)] ${playing ? "animate-[spin_7s_linear_infinite]" : ""}`} style={{ background: "radial-gradient(circle, #0b0f0d 0 18%, var(--thread) 19% 38%, #1d2621 39% 62%, #2c3a33 63% 100%)" }} aria-hidden />
    </div>
  );
}
