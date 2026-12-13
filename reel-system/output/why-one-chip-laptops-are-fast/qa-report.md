# QA report: why-one-chip-laptops-are-fast

**Result: FAIL** (round 10; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T12:39Z

Failing:
- first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?"

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 37.30 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 111 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.73 s (from 6.97 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 2.73 s) |
| WARN | beats >= 0.25 s apart | 36.03/36.27 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| FAIL | first line 8 words or fewer | 9 words: "Why can a 16-gig laptop beat a 32-gig one?" |
| PASS | hook payload word by 1.2 s | "16-gig" at 0.56 s |
| PASS | ends 0.2 s after the last word | video 1119 frames, last word ends 37.08 s -> expected 1119 |
| PASS | length 25-60 s | 37.30 s |
| WARN | sfx no denser than 1 per 1.5 s | 11 sfx requested, 2 closer than 1.5 s (the mixer drops those); ~1 per 3.4 s |
| PASS | layout: mascot poses exist | 29 cue(s); poses: off, open-palm, arms-wide, point, count-1, point-up, think, count-2, count-3, hold, hands-together, stop, facepalm, lean, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | no running index in this video |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -26 LUFS, music stem -46 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 9 sfx: pop@1.733s, pop@5.567s, pop@12.867s, whoosh@18.1s, pop@19.6s, whoosh@23.6s, pop@28.733s, whoosh@32.5s, whoosh@35.633s |
| WARN | final loudness about -14 LUFS | -15.65 LUFS integrated, true peak -1.93 dBTP |
| PASS | true peak below -1 dBTP | -1.93 dBTP |

## 4. Stills (57 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the race with '16 GB' vs '32 GB', both chip tiles and the caption 'Why' (hook unchanged).

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 01_t0.17_shot-s1-studio.png | 0.17 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 02_t0.43_beat-s1.0-go.png | 0.43 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 04_t0.73_beat-s1.1-land.png | 0.73 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 05_t1.00_1.0s.png | 1.00 s | PASS | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 06_t1.90_beat-s1.2-win.png | 1.90 s | WARN: bright pixels at the left/right edge (154): possible cut-off | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 07_t2.23_beat-s1.3-land.png | 2.23 s | WARN: bright pixels at the left/right edge (198): possible cut-off | PASS: journey wide: dark studio, silver Mac and gunmetal gaming laptop (RGB strip) in 3/4 view with thickness, ghost reflections and contact shadows, hero ~90% width, chip tiles, 16 GB / 32 GB; Spool bottom third, pose per line |
| 08_t3.73_shot-s2-studio.png | 3.73 s | WARN: bright pixels at the left/right edge (133): possible cut-off | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 09_t4.23_beat-s2.0-land.png | 4.23 s | WARN: bright pixels in the right IG column (203) | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 10_t5.03_beat-s2.1-land.png | 5.03 s | PASS | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 11_t5.43_mascot-m2-armswide.png | 5.43 s | PASS | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 12_t5.73_beat-s2.2-show0.png | 5.73 s | PASS | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 13_t6.43_beat-s2.3-land.png | 6.43 s | WARN: bright pixels in the right IG column (3643) | PASS: continuous push (no cut) Mac -> deck slides back -> drawn logic board -> M5 package (s 6) -> LPDDR5X macro (s 20): engraved marking fills the width, BGA balls and 0402 parts visible, crisp (HiLeaf), tiny mono callout top-left, edge blur; 16 GB number |
| 14_t7.13_shot-s3-studio.png | 7.13 s | PASS | PASS: log-scale hop out and across to the gaming laptop board (deck slides away, cooler lifts); a purple trace runs to the processor, whose die stands up grey |
| 15_t8.57_mascot-m4-count1.png | 8.57 s | PASS | PASS: log-scale hop out and across to the gaming laptop board (deck slides away, cooler lifts); a purple trace runs to the processor, whose die stands up grey |
| 16_t9.17_mascot-m5-pointup.png | 9.17 s | PASS | PASS: log-scale hop out and across to the gaming laptop board (deck slides away, cooler lifts); a purple trace runs to the processor, whose die stands up grey |
| 17_t9.87_shot-s4-studio.png | 9.87 s | PASS | PASS: push-in on the CPU: on 'processor' (purple caption box) its windows light purple bottom-up, purple glow on the board, circuit traces on the die; ring + leader callout PROCESSOR / Core Ultra 7 255HX / the thinker, each line on its word |
| 18_t10.17_mascot-m6-think.png | 10.17 s | PASS | PASS: push-in on the CPU: on 'processor' (purple caption box) its windows light purple bottom-up, purple glow on the board, circuit traces on the die; ring + leader callout PROCESSOR / Core Ultra 7 255HX / the thinker, each line on its word |
| 19_t10.90_shot-s5-studio.png | 10.90 s | PASS | PASS: green trace leads the camera to the GPU, which stands up grey and lights green on 'graphics' (green box); GDDR7 rise into green-steel lockers on 'locker'; callout GRAPHICS CARD / RTX 5060 Laptop GPU / its own small locker; 8 GB number |
| 20_t11.47_mascot-m8-point.png | 11.47 s | PASS | PASS: green trace leads the camera to the GPU, which stands up grey and lights green on 'graphics' (green box); GDDR7 rise into green-steel lockers on 'locker'; callout GRAPHICS CARD / RTX 5060 Laptop GPU / its own small locker; 8 GB number |
| 21_t12.80_mascot-m9-pointup.png | 12.80 s | PASS | PASS: green trace leads the camera to the GPU, which stands up grey and lights green on 'graphics' (green box); GDDR7 rise into green-steel lockers on 'locker'; callout GRAPHICS CARD / RTX 5060 Laptop GPU / its own small locker; 8 GB number |
| 22_t13.03_beat-s5.0-show0.png | 13.03 s | PASS | PASS: green trace leads the camera to the GPU, which stands up grey and lights green on 'graphics' (green box); GDDR7 rise into green-steel lockers on 'locker'; callout GRAPHICS CARD / RTX 5060 Laptop GPU / its own small locker; 8 GB number |
| 23_t13.73_shot-s6-studio.png | 13.73 s | PASS | PASS: amber trace to the SO-DIMM; DRAM packages light amber on 'RAM' (amber box) |
| 24_t14.47_mascot-m11-hold.png | 14.47 s | PASS | PASS: amber trace to the SO-DIMM; DRAM packages light amber on 'RAM' (amber box) |
| 25_t15.43_mascot-m12-openpalm.png | 15.43 s | WARN: bright pixels in the right IG column (197) | PASS: amber trace to the SO-DIMM; DRAM packages light amber on 'RAM' (amber box) |
| 26_t16.13_shot-s7-studio.png | 16.13 s | WARN: bright pixels in the right IG column (267) | PASS: DRAM packages grow into amber-lit bookshelves on 'library'; callout RAM / DDR5 SO-DIMM 32 GB / the main library |
| 27_t17.70_mascot-m14-hold.png | 17.70 s | PASS | PASS: DRAM packages grow into amber-lit bookshelves on 'library'; callout RAM / DDR5 SO-DIMM 32 GB / the main library |
| 28_t18.27_shot-s8-studio.png | 18.27 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 29_t18.67_beat-s8.0-land.png | 18.67 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 30_t19.03_beat-s8.1-land.png | 19.03 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 31_t19.77_beat-s8.2-show0.png | 19.77 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 32_t20.50_beat-s8.3-land.png | 20.50 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 33_t21.10_beat-s8.4-land.png | 21.10 s | PASS | PASS: camera drops to ground level down the PCIe trace, which becomes the hallway; papers travel; 64 GB/s number |
| 34_t21.70_shot-s9-studio.png | 21.70 s | WARN: stage area looks empty (0 lit pixels) | PASS: DRAM macro (s 21): engraved package text, passives, ball strip, edge blur, heat on 'energy'; 640 pJ number |
| 35_t22.63_beat-s9.0-show0.png | 22.63 s | PASS | PASS: DRAM macro (s 21): engraved package text, passives, ball strip, edge blur, heat on 'energy'; 640 pJ number |
| 36_t23.77_shot-s10-studio.png | 23.77 s | PASS | PASS: hop to the M5 package (lime glow on its shared memory): die blocks light purple / green / lime in turn, no cut; callout APPLE M5 |
| 37_t24.77_mascot-m19-count3.png | 24.77 s | WARN: bright pixels in the right IG column (175) | PASS: hop to the M5 package (lime glow on its shared memory): die blocks light purple / green / lime in turn, no cut; callout APPLE M5 |
| 38_t25.33_mascot-m20-handstogether.png | 25.33 s | WARN: bright pixels in the right IG column (226) | PASS: hop to the M5 package (lime glow on its shared memory): die blocks light purple / green / lime in turn, no cut; callout APPLE M5 |
| 39_t26.30_shot-s11-studio.png | 26.30 s | WARN: bright pixels in the right IG column (237) | PASS: top-down: the M5 top becomes the shared table with a lime ring, purple and green readers on one page; tick on 'no copies' |
| 40_t27.73_mascot-m22-point.png | 27.73 s | PASS | PASS: top-down: the M5 top becomes the shared table with a lime ring, purple and green readers on one page; tick on 'no copies' |
| 41_t28.90_beat-s11.0-show0.png | 28.90 s | PASS | PASS: top-down: the M5 top becomes the shared table with a lime ring, purple and green readers on one page; tick on 'no copies' |
| 42_t29.80_shot-s12-studio.png | 29.80 s | PASS | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 43_t30.07_beat-s12.0-land.png | 30.07 s | WARN: bright pixels at the left/right edge (141): possible cut-off | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 44_t30.57_beat-s12.1-land.png | 30.57 s | WARN: bright pixels at the left/right edge (486): possible cut-off | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 45_t30.80_mascot-m25-lean.png | 30.80 s | WARN: bright pixels at the left/right edge (854): possible cut-off | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 46_t31.47_beat-s12.2-land.png | 31.47 s | WARN: bright pixels at the left/right edge (1205): possible cut-off | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 47_t31.97_beat-s12.3-land.png | 31.97 s | WARN: bright pixels at the left/right edge (1245): possible cut-off | PASS: pull back to both laptops (decks and lids restored), bandwidth screens 153 vs 384 GB/s, 'shared pool' / 'own locker' |
| 48_t32.67_shot-s13-unspool.png | 32.67 s | PASS | PASS: house CTA phone showing a reel (unspool.cc in lime header, notes -> reel -> quiz); Spool fully in frame |
| 49_t33.50_beat-s13.1-ui2.png | 33.50 s | PASS | PASS: house CTA phone showing a reel (unspool.cc in lime header, notes -> reel -> quiz); Spool fully in frame |
| 50_t34.87_beat-s13.2-ui3.png | 34.87 s | PASS | - |
| 51_t35.47_beat-s13.3-ui4.png | 35.47 s | PASS | - |
| 52_t35.80_shot-s14-studio.png | 35.80 s | WARN: bright pixels at the left/right edge (1157): possible cut-off | - |
| 53_t36.20_beat-s14.0-cam30172058.png | 36.20 s | WARN: bright pixels at the left/right edge (377): possible cut-off | - |
| 54_t36.43_beat-s14.1-cam10170056.png | 36.43 s | PASS | - |
| 55_t36.73_mascot-m28-off.png | 36.73 s | PASS | - |
| 56_t37.27_last.png | 37.27 s | PASS | - |

### Visual review notes

Every still in frames/ looked at by hand, plus 3 fps contact sheets in the reference layout (z0/z16/z32). Each new element compared with its reference image in refs.md (MacBook Pro logic board, M1 Pro package, SK hynix DRAM / BGA / 0402 macro refs, office tower at night, banker's lamp, lockers, bookshelves). No photo appears in any frame: everything is drawn in code.



Known owner decision (not fixed): the hook line is 9 words (timing check FAIL 'first line 8 words or fewer'), kept as recorded.
Pixel-check WARNs are drawn product art reaching the IG column or frame edge while the camera is zoomed in; no text, label or Spool is there.

Round 11 (owner: "look how it highlights a component"): one colour per part, the same in the caption box (processor purple, graphics green, RAM amber, shared memory lime); each part stands grey, then its cells light bottom-up in 0.4 s on its word with a glow on the board and circuit traces on the die; earlier parts keep a dim glow; a ring dot on the part with a 1 px leader to a three-line label (PART / real model / role) in the darkened top, each line on its word; the camera pushes in while it lights; a trace in the next part's colour leads the camera to it. 5 fps CPU / GPU strips compared with the reference layout.
Round 10 (owner: "look how they zoom in on the graphics and the detail"): s1-s12 are one world with one keyframed camera (camera 'join', no cuts or fades): laptops -> board -> package -> chip surface, 3-10x per level, up to s 21 on the DRAM/LPDDR surfaces with engraved text filling the width and solder balls visible; eased 0.6-1.2 s moves land on the spoken word with a 2%/s drift between; detail builds as the camera arrives (cooler lifts, chips extrude, labels type on); the metaphors grow out of the hardware (CPU -> tower, GDDR7 -> lockers, DRAM -> shelves, PCIe trace -> hallway, M5 top -> shared table with glowing ring); tiny monospace PART / model / role callouts top-left of the part only while the camera is on it; vignette, edge blur on macro, specular sweeps. 'Illustration ·' footers and tag pills removed; big number callouts kept.
Round 8/7 fixes kept: CTA audio, unspool.cc on the phone, drawn (not photo) products, NVIDIA mark fitted, gunmetal gaming laptop.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | - |
| 2 | FAIL (visual review by hand) | faster.: 153/384 GB/s specs overlap the RAM top and the board is cropped at the left edge under the catch camera | camera pulls back to 1.15x on '64' so the specs clear the board; phone 1.2x; new beats (cam push on 'processor,', CPU glow on 'thinker.', GPU glow on 'card,', RAM glow on 'RAM,', push on 'library.', dolly on 'tops.'); 4 sfx dropped |
| 3 | PASS | - | catch camera changed to 585,985 at 1.15x so both specs sit clear of the board and nothing is cropped |
| 4 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | new contest hook: two laptops race (16 GB one-chip wins, illustration from research.md 6), new hook line 'Why can a 16-gig laptop beat a 32-gig one?' (one new take for that line; old first sentence cut between sentences), Spool off in the hook, race at 0% as the loop shot, 8 GB spec moved to the locker line |
| 5 | FAIL | first line 8 words or fewer: 9 words (owner decision); pixel check FAIL 31_t21.10: hallway ceiling light in the top safe zone; last frame crops the 16 GB laptop and label | studio rebuild (owner 2026-12-13): photoreal laptops, PC photo, package, die, DDR5 macro, school metaphor worlds, 14 shots, a reference for every element |
| 6 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | studio scene keeps the top safe zone black; loop shot pulls back to the frame-0 framing; footnote band fades to black |
| 7 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | extremely realistic animated rebuild: no photos (drawn laptops, laptop mainboard, package, SO-DIMM macro), NVIDIA full mark on the tile, Spool 340 px, camera drift |
| 8 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | CTA audio: sliver of 'So,' before the inserted pause muted + fade-in, CTA click dropped, effects >= 10 dB under audible words, look-ahead limiter (no chopped syllables); phone shows unspool.cc; quiz card opaque (no REEL ghost); Spool feet in frame |
| 9 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | rounds 10-11: one continuous journey camera, 3-4 zoom levels (laptops→board→part→surface) landing on words, detail builds in, metaphors grow from the hardware; component highlight: colour per part matching the caption box (processor purple, graphics green, RAM amber, shared lime), bottom-up light-up on the word, circuit traces, ring + leader callouts with real models, hand-off traces; lean pose inside Spool's box; no blank frames |
| 10 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | owner "There's pause after quizzes": the 1.8 s inserted silence after 'quizzes.' cut from voice.mp3 (exact inserted samples, no new take; 'So,' whole again, gap 0.27 s), words/shots after it -1.8 s, quiz card on 'then' and answer tapped in 'quizzes.'; 37.30 s |
