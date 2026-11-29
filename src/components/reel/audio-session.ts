"use client";

// iPhones (Safari 16.4+) put a page that uses Web Audio (the loading game's blips, the music bed) in the "ambient"
// audio session, which the silent switch mutes. A reel that started right after the loading game then played its
// voiceover silently. Asking for "playback" makes the voice and music play like a video does, switch or not.
type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function playbackSession() {
  if (typeof navigator === "undefined") return;
  const s = (navigator as AudioSessionNav).audioSession;
  try {
    if (s && s.type !== "playback") s.type = "playback";
  } catch {
    /* older browsers: nothing to set */
  }
}
