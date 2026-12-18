# How Unspool labels AI-generated content

Last checked: 17 Dec 2026. This is an engineering note, not legal advice. Have a lawyer confirm the reading
below before relying on it.

## What the law asks (EU AI Act, Article 50)

Read in the Official Journal text (Regulation (EU) 2024/1689, Art. 50, as amended by the Digital Omnibus,
Regulation (EU) 2026/1744):

| Duty | Who | Applies to Unspool? |
|---|---|---|
| **50(1)** Tell people they are interacting with an AI system, unless that is obvious | Provider | Barely. Someone typing an edit request knows it goes to an AI. A chat or voice tutor would change that. |
| **50(2)** Mark outputs (synthetic audio, image, video or text) "in a machine-readable format and detectable as artificially generated" | Provider | **Yes.** Unspool provides the system that writes the scripts and makes the AI voice. |
| **50(4)** Disclose deepfakes, and AI text published to inform the public on matters of public interest | Deployer | Not today. A generic AI narrator explaining a document is not a deepfake ("resembles existing persons ... and would falsely appear ... authentic", Art. 3(60)). A cloned real voice or a realistic real person would be. |
| **50(5)** Give the information above clearly, at the latest at first exposure, and accessibly | Both | Yes, for whatever labels we show. |

Dates: Article 50 applies from **2 Aug 2026** (Art. 113). New Art. 111(4) gives systems already on the EU market
before 2 Aug 2026 until **2 Dec 2026** to comply with 50(2). Either way the marking duty is in force now.

So the hard legal duty is the **machine-readable mark**. A visible "Made with AI" label is not strictly required
by 50(2), but it is what the Commission's Code of Practice on marking and labelling (10 Jun 2026, voluntary)
expects in practice, it is what platforms ask of creators (TikTok says it may label uploads that carry C2PA credentials automatically), and it
protects viewers of a shared reel, who didn't make it and may not know it's AI.

## What Unspool does today

| Where | Visible label | Machine-readable mark | Code |
|---|---|---|---|
| Shared reel page `/r/<code>` | "AI-generated" chip in the corner of the video from the first frame; "Made with AI" note with a link to the Terms under the promo | The page only: schema.org JSON-LD `VideoObject` with `digitalSourceType: CompositeWithTrainedAlgorithmicMediaDigitalSource`. It does not mark the reel's audio or video themselves (see "Still open" below) | `src/components/legal/ai-label.tsx`, `src/components/share/public-reel.tsx` |
| Demo `/s/demo` | Not yet (proposed as a follow-up; that file is outside the compliance PR) | Not yet | `src/components/spool/demo-videos.tsx` |
| Your own reels (Studio, "About this reel", More options) | Not yet (proposed); the person made it, so this is courtesy, not a duty | n/a | `src/components/spool/workbench.tsx`, `src/components/reel/more-sheet.tsx` |
| MP4 download | Downloads are off (`src/lib/features.ts`) | Not yet: add the MP4 tags below before switching downloads on | `worker/record.ts` |
| Demo MP4s in `public/demo/` | n/a | Not yet: re-mux with the tags below | |
| Voiceover MP3s | n/a | **None yet.** They are streamed in pieces and cut, so ID3 tags would be in the way | `src/lib/tts.ts` |

### Still open: the mark on the output itself

Art. 50(2) asks for the *outputs* to be marked. The JSON-LD above labels the share page; it does not travel with the
audio, and a tool that checks a saved file will not see it. The synthetic part of every reel is its voiceover, which
the player streams in the app and on `/r/<code>`, and it carries no mark yet. Downloads are off, so no MP4 leaves
Unspool today. The Art. 111(4) window for systems already on the market closed on 2 Dec 2026, so treat this as the
main open item, not a nice-to-have. Options (owner's decision, ideally with a lawyer): tags or a C2PA manifest on the
stored voice take once the player can take them, an audio watermark if the voice provider offers one for API output,
and the MP4 tags below on every file that leaves Unspool.

The labels' wording lives in one place, `src/components/legal/ai-label.tsx`. Keep it true: the script is written by
AI (from a document or a typed topic), and the voice is synthetic. Don't call the visuals "AI images" unless image
generation (`FAL_KEY` / `REPLICATE_API_TOKEN`) is switched on.

## The mark for files

The IPTC code for "a composite with at least one AI-generated part":
`http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia`
(schema.org: `https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource`).

First layer, MP4 tags (checked with ffmpeg 6 on `public/demo/reel-1.mp4`: stream copy, no re-encode, 302 bytes
larger, tags read back with ffprobe):

```sh
ffmpeg -i in.mp4 -map 0 -c copy -movflags +faststart \
  -metadata comment="Made with AI by Unspool (unspool.cc): AI-written script and AI voice. IPTC digitalSourceType: http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia" \
  -metadata description="AI-generated study reel" \
  -metadata artist="Unspool (AI-generated)" out.mp4
```

Plain tags are weak: most social platforms strip them on upload, and summaries of the final Code of Practice
(10 Jun 2026) say it expects marking metadata to be digitally signed and time-stamped, which plain tags are not. The
interoperable standard is **C2PA Content Credentials** (a signed manifest with the same `digitalSourceType`), which
TikTok can read. The Code also offers official EU icons for visible labels; the chip on `/r/` uses text for now. Adding it needs a signing
certificate and the `c2patool` binary in the recorder image: an owner decision, because it is a new vendor
certificate and an install.

## Rules for new surfaces

- Anything that shows a reel to someone who didn't make it (a share page, an embed, an ad, a social post made by
  Unspool) carries the visible label from the first second, as real text (screen readers read it), with enough
  contrast.
- Anything that lets a reel leave Unspool as a file carries the machine-readable mark.
- Never make an AI likeness of a real person, and never clone a real voice without written consent: that turns a
  reel into a deepfake under Art. 50(4).
