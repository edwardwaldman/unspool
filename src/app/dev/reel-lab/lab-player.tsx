"use client";

import { useEffect, useState } from "react";
import { AuthModal } from "@/components/auth/auth-modal";
import { openAuth } from "@/components/auth/auth-store";
import { Feed, type FeedItem, type PlayGateState } from "@/components/reel/feed";
import { PREVIEW_REASON } from "@/components/spool/spool-feed";
import { SAMPLE_SPOOL } from "@/lib/sample";
import type { ReelScript } from "@/lib/schema";
import { buildSegments } from "@/lib/segments";
import type { SegmentAudioDTO } from "@/lib/spool-types";

/** A short tone as a WAV data URI (dev only): lets the lab test real <audio> playback without a voice service. */
function tone(freq: number, seconds = 2.5) {
  const rate = 8000, n = Math.floor(rate * seconds);
  const buf = new Uint8Array(44 + n);
  const dv = new DataView(buf.buffer);
  const w = (o: number, t: string) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); dv.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, "data"); dv.setUint32(40, n, true);
  for (let i = 0; i < n; i++) buf[44 + i] = 128 + Math.round(40 * Math.sin((2 * Math.PI * freq * i) / rate));
  let bin = "";
  buf.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

export function LabPlayer({ script, gate = false, multi = false, net = false, speech, siblings = [] }: { script: ReelScript; gate?: boolean | "old"; /** Three reels with tone "voices", to test that only one plays. */ multi?: boolean; /** Multi with signed-looking network URLs (re-signed every rebuild), served by the test's own route. */ net?: boolean; /** ?speech=1: a spoken stand-in voiceover made locally (./speech), with exact word timings; lead/tail = silence around each clip. */ speech?: { lead?: number; tail?: number }; /** The document's other reels (title and hook only), as the real spool sends them: the outro teases the next one. */ siblings?: { index: number; title: string; hook: string }[] }) {
  // ?multi=1 re-creates the reels every 2 s, like the spool page's polling while later reels are still being made.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!multi) return;
    const t = setInterval(() => setTick((n) => n + 1), 2000);
    return () => clearInterval(t);
  }, [multi]);
  // ?speech=1: each reel's clips, made by the lab's own route (one set per reel, at their own paths).
  const [voices, setVoices] = useState<Record<string, SegmentAudioDTO>[] | null>(null);
  const lead = speech?.lead;
  const tail = speech?.tail;
  const wantSpeech = Boolean(speech);
  useEffect(() => {
    if (!wantSpeech) return;
    let live = true;
    const segments = buildSegments(script).map((s) => ({ key: s.key, speech: s.speech }));
    Promise.all(
      (multi ? [1, 2, 3] : [0]).map((reel) =>
        fetch("/dev/reel-lab/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segments, lead, tail, reel }) })
          .then((r) => r.json() as Promise<{ audio: Record<string, SegmentAudioDTO> }>)
          .then((b) => b.audio),
      ),
    ).then((all) => live && setVoices(all));
    return () => {
      live = false;
    };
  }, [wantSpeech, script, multi, lead, tail]);
  if (wantSpeech && !voices) return <div data-testid="lab-voice-loading" style={{ padding: 24, fontFamily: "monospace" }}>Making the lab voice…</div>;
  if (multi) {
    void tick;
    const keys = [...script.beats.map((_, i) => `b${i}`), "quiz_q", "quiz_a", "outro"];
    const reels = [1, 2, 3].map((n) => ({
      id: `lab-${n}`, index: n, title: script.title, hook: "", status: "ready" as const, locked: false, script: { ...script, index: n },
      audio: voices
        ? voices[n - 1]
        : Object.fromEntries(
            keys.map((k, j) => [
              k,
              { url: net ? `https://lab.supabase.co/storage/v1/object/sign/audio/${n}-${j}.wav?token=${tick}` : tone(220 * n + j * 10), duration: 2.5, words: [] },
            ]),
          ),
    }));
    const sp = { ...SAMPLE_SPOOL, id: "lab", demo: false, title: script.title, totalReels: 3, freeReels: 3, reels };
    return (
      <div style={{ height: "100dvh" }}>
        <Feed items={reels.map((r) => ({ key: r.id, spool: sp, reel: r }))} viewer={null} tab="doc" />
      </div>
    );
  }
  const others = siblings.filter((r) => r.index !== script.index).map((r) => ({ id: `lab-s${r.index}`, index: r.index, title: r.title, hook: r.hook, status: "pending" as const, locked: true }));
  const spool = { ...SAMPLE_SPOOL, id: "lab", demo: false, title: script.title, totalReels: Math.max(1, script.index, ...others.map((r) => r.index)), freeReels: 1, reels: [{ id: "lab-1", index: script.index, title: script.title, hook: "", status: "ready" as const, locked: false, script, ...(voices ? { audio: voices[0] } : {}) }, ...others] };
  return (
    <div style={{ height: "100dvh" }}>
      <LabGateFeed items={[{ key: "lab-1", spool, reel: spool.reels[0] }]} gate={gate} />
    </div>
  );
}

/**
 * ?gate=1: the signed-out preview as the spool page runs it (play pill, 5 seconds, paused under the sign-up button, the
 * sign-up sheet with its reason). ?gate=old: the screen before Dec 15 2026 (the pill opened sign-up at once).
 */
function LabGateFeed({ items, gate }: { items: FeedItem[]; gate: boolean | "old" }) {
  const [phase, setPhase] = useState<PlayGateState["phase"]>("poster");
  const ask = () => openAuth("signup", gate === "old" ? {} : { reason: PREVIEW_REASON });
  const g: PlayGateState | undefined = !gate
    ? undefined
    : gate === "old"
      ? { phase: "poster", play: ask, reached: ask, signUp: ask }
      : {
          phase,
          play: () => setPhase("preview"),
          reached: () => {
            setPhase("paused");
            ask();
          },
          signUp: ask,
        };
  return (
    <>
      <Feed items={items} viewer={null} tab="doc" gate={g} />
      <AuthModal />
    </>
  );
}
