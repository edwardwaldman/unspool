# QA report: why-one-chip-laptops-are-fast

**Result: PASS** (round 3; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T03:48Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 38.60 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.47 s (from 3.20 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.47 s) |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 8 words: "8 gigs for graphics, in a 32-gig PC." |
| PASS | hook payload word by 1.2 s | "8" at 0.00 s |
| PASS | ends 0.2 s after the last word | video 1158 frames, last word ends 38.39 s -> expected 1158 |
| PASS | length 25-60 s | 38.60 s |
| WARN | sfx no denser than 1 per 1.5 s | 12 sfx requested, 1 closer than 1.5 s (the mixer drops those); ~1 per 3.2 s |
| PASS | layout: mascot poses exist | 17 cue(s); poses: point, point-right, thumbs-up, count-1, count-2, count-3, stop, point-up, facepalm, hands-together, shrug, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | 3 indexed item(s): 01 processor · the thinker, 02 graphics card · its own locker, 03 ram · the main library |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.55 LUFS, music stem -45.55 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 11 sfx: pop@1.6s, whoosh@3.2s, pop@5.067s, pop@12.367s, pop@19.1s, whoosh@23.667s, pop@27.5s, whoosh@29.4s, whoosh@32s, click@35.433s, whoosh@36.933s |
| PASS | final loudness about -14 LUFS | -15.12 LUFS integrated, true peak -2.58 dBTP |
| PASS | true peak below -1 dBTP | -2.58 dBTP |

## 4. Stills (55 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **not stated**

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 is a payload frame: the PC board (green PCB, nickel CPU lid, two DIMMs, red chipset heatsink, card with bracket) with the '8 GB · the graphics card's own' spec already up; caption '8' in gold; Spool points at it. |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | PASS: board settles out of its burst; spec stays clear of the board top. |
| 02_t0.43_beat-s1.0-setvram18.png | 0.43 s | PASS | PASS: VRAM 'locker' glow comes up on 'gigs'; rings start on the four memory chips around the GPU die (refs: graphics-card 12, laptop board in motherboard sheet). |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: 0.5 s: rings on the card's memory chips; nothing cut off. |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: 1.0 s: same composition, rings fully drawn. |
| 05_t1.77_beat-s1.2-show1.png | 1.77 s | PASS | PASS: '32 GB · RAM in the PC' spec pops on '32-gig' beside the 8 GB card; both specs above the board, below the caption band. |
| 06_t2.40_beat-s1.4-assemble.png | 2.40 s | PASS | PASS: board assembles on 'PC.'; numbers still readable. |
| 07_t3.37_shot-s2-exploded.png | 3.37 s | PASS | PASS: pan to the one-chip laptop: the same board with the parts merged into one package (blue CPU cores, amber GPU cores, two memory packages beside the die, per EE Times / AnandTech M1 package descriptions); 'One-chip laptop' pill. |
| 08_t4.83_beat-s2.0-setshared110.png | 4.83 s | PASS | PASS: shared pool glow on 'shared'; Spool thumbs-up. |
| 09_t5.23_beat-s2.1-show1.png | 5.23 s | PASS | PASS: '16 GB · one shared pool' spec on '16-gig' (Apple MacBook Pro M5 tech specs). |
| 10_t5.93_beat-s2.2-setread112.png | 5.93 s | PASS | PASS: page lifts off the pool on 'pool.' with read beams to both halves. |
| 11_t6.63_shot-s3-exploded.png | 6.63 s | PASS | PASS: back inside the PC for the walkthrough; full board framed, footnote 'Illustration'. |
| 12_t7.97_beat-s3.0-show0.png | 7.97 s | PASS | PASS: 01 Processor · the thinker: camera on the socket, lid glows blue; pill and leader land on the lid; Spool count-1. |
| 13_t8.60_beat-s3.4-cam4061000142.png | 8.60 s | PASS | PASS: camera pushes in on 'processor,' (fills the 1.5 s gap); pill stays in screen space above the board. |
| 14_t9.57_beat-s3.5-setcpu0558.png | 9.57 s | PASS | PASS: glow settles on 'thinker.'; nothing under the mascot. |
| 15_t10.40_beat-s3.6-hide0.png | 10.40 s | PASS | PASS: 02 Graphics card · its own locker: camera on the card; bracket with display ports reads as a graphics card (refs: every card in graphics-card sheet has one). |
| 16_t11.30_beat-s3.11-setgpu18.png | 11.30 s | PASS | PASS: GPU package glows on 'card,'. |
| 17_t12.53_beat-s3.12-setvram18.png | 12.53 s | PASS | PASS: the four VRAM chips get the gold locker glow on 'locker.'. |
| 18_t13.23_beat-s3.13-hide1.png | 13.23 s | PASS | PASS: 03 RAM · the main library: camera on the DIMMs. |
| 19_t13.87_beat-s3.18-setram068.png | 13.87 s | PASS | PASS: sticks start to glow on 'RAM,'; black chips in a row, gold edge fingers, latches (refs: ram-stick 10-12). |
| 20_t14.83_beat-s3.20-setram18.png | 14.83 s | PASS | PASS: push on 'library.'; board kept above the bottom zone (layout check passes). |
| 21_t15.73_beat-s3.22-hide2.png | 15.73 s | PASS | PASS: pull back to the whole board on 'work'. |
| 22_t17.10_beat-s3.26-setcopy110.png | 17.10 s | PASS | PASS: photocopies leave the RAM and stack up on 'photocopied'. |
| 23_t18.20_beat-s3.27-cam530108014.png | 18.20 s | WARN: bright pixels at the left/right edge (71): possible cut-off | PASS: camera on the narrow lane on 'narrow'; rings on the lane walls. |
| 24_t18.53_beat-s3.29-show11.png | 18.53 s | PASS | PASS: 'The hallway · PCIe' pill on 'hallway.', copies queued in the lane. |
| 25_t19.27_beat-s3.30-show3.png | 19.27 s | WARN: bright pixels in the right IG column (170) | PASS: '64 GB/s · PCIe 5.0 x16, each way, at best' spec on '64'; camera pulled back so the spec sits clear of the RAM (round-1 overlap fixed). |
| 26_t20.63_beat-s3.33-cam530990122.png | 20.63 s | WARN: bright pixels in the right IG column (177) | PASS: small dolly on 'tops.'; spec still clear. |
| 27_t21.67_beat-s3.34-setheat110.png | 21.67 s | WARN: bright pixels in the right IG column (181) | PASS: heat wisps rise off the lane on 'copy'. |
| 28_t22.13_beat-s3.35-show4.png | 22.13 s | WARN: bright pixels in the right IG column (188) | PASS: '640 pJ · fetch 32 bits; a multiply: 3.7' spec in the loss colour beside 64 GB/s; both clear of the board (CS231n / Horowitz 2014). |
| 29_t22.70_mascot-m9-facepalm.png | 22.70 s | WARN: bright pixels in the right IG column (176) | PASS: Spool facepalm on the energy line. |
| 30_t23.27_beat-s3.36-hide3.png | 23.27 s | WARN: bright pixels in the right IG column (191) | PASS: specs leave on 'One'; copies still moving (they fade with the merge). |
| 31_t23.83_beat-s3.40-setmerge130.png | 23.83 s | PASS | PASS: merge on 'packs': CPU lid and GPU package slide together into one package. |
| 32_t24.73_beat-s3.43-show5.png | 24.73 s | PASS | PASS: 'Processor' pill on the merged package. |
| 33_t25.03_beat-s3.44-show6.png | 25.03 s | PASS | PASS: 'Graphics' pill added. |
| 34_t25.30_beat-s3.45-show7.png | 25.30 s | PASS | PASS: 'Memory' pill added: all three side by side; leaders land on their blocks. |
| 35_t26.03_beat-s3.46-setshared110.png | 26.03 s | PASS | PASS: pills clear; the two memory packages light as one pool on 'shared'. |
| 36_t26.40_beat-s3.50-show8.png | 26.40 s | PASS | PASS: 'One shared pool' pill on 'library.'. |
| 37_t27.13_beat-s3.51-setread112.png | 27.13 s | PASS | PASS: page rises over the pool; both halves read it. |
| 38_t27.67_beat-s3.53-show9.png | 27.67 s | PASS | PASS: green check verdict on 'same' (no copies); Spool points. |
| 39_t28.40_beat-s3.54-hide8.png | 28.40 s | PASS | PASS: pill clears on 'no'; check holds; Spool stop pose for 'no copies'. |
| 40_t29.57_shot-s4-exploded.png | 29.57 s | PASS | PASS: dolly-out to the PC for the catch; board centred, Spool shrugs. |
| 41_t30.23_beat-s4.0-focus6.png | 30.23 s | PASS | PASS: camera on the card on 'graphics'. |
| 42_t30.63_beat-s4.1-setvram18.png | 30.63 s | PASS | PASS: locker glow returns on 'locker'; '384 GB/s · the card's own memory' spec (NVIDIA RTX 50 laptop table). |
| 43_t31.13_beat-s4.3-show1.png | 31.13 s | PASS | PASS: '153 GB/s · one-chip shared pool' spec (Apple M5) beside it on 'still'. |
| 44_t31.47_beat-s4.4-cam585985115.png | 31.47 s | PASS | PASS: camera settles on 'faster.' with both specs clear of the RAM (round-2 overlap and left-edge crop fixed). |
| 45_t32.17_shot-s5-unspool.png | 32.17 s | PASS | PASS: CTA: Unspool phone slides up on 'Unspool' (phone at 1.2x, round-2 change); halo behind. |
| 46_t32.83_beat-s5.0-ui1.png | 32.83 s | PASS | PASS: notes card writes on 'turns' (SoC = one chip, ...). |
| 47_t33.53_beat-s5.1-ui2.png | 33.53 s | PASS | PASS: notes card becomes a reel on 'into' (bars PCIe 64 vs POOL 153 grow in the next frames; checked in preview f1022). |
| 48_t34.50_beat-s5.2-ui3.png | 34.50 s | PASS | PASS: quiz card slides up on 'quizzes.' (Why can a one-chip laptop skip the copies?). |
| 49_t35.60_beat-s5.3-ui4.png | 35.60 s | PASS | PASS: held CTA: 'One shared memory' picked with a gold check; others fade. |
| 50_t36.17_beat-s5.4-ui4.png | 36.17 s | PASS | PASS: held CTA continues; caption holds 'then quizzes.' through the 1.8 s pause. |
| 51_t37.10_shot-s6-exploded.png | 37.10 s | PASS | PASS: loop: back to the PC on 'So,' (phone fading out for a few frames, motion only). |
| 52_t37.50_beat-s6.0-setvram110.png | 37.50 s | PASS | PASS: '8 GB' spec returns on 'back' as in frame 0; locker glow. |
| 53_t37.93_beat-s6.2-burst.png | 37.93 s | PASS | PASS: burst starts on 'PC...'. |
| 54_t38.57_last.png | 38.57 s | PASS | PASS: last frame: board and 8 GB spec match frame 0, so the loop reads cleanly. |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key), plus preview stills between beats, and the board art checked against refs.md (motherboard, graphics card, RAM stick, processor chip sheets; SoC package and PCIe slot web references).

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL (visual review by hand) | burns energy.: 64 GB/s and 640 pJ specs sit on top of the RAM under the 1.4x hallway zoom; CTA phone small (1.0x) for the held CTA; 4 gaps over 1.5 s with no new beat (7.8-10.2, 10.2-12.4, 13.1-14.7, 19.1-21.5 s); 16 sfx, 5 closer than 1.5 s | first render |
| 2 | FAIL (visual review by hand) | faster.: 153/384 GB/s specs overlap the RAM top and the board is cropped at the left edge under the catch camera | camera pulls back to 1.15x on '64' so the specs clear the board; phone 1.2x; new beats (cam push on 'processor,', CPU glow on 'thinker.', GPU glow on 'card,', RAM glow on 'RAM,', push on 'library.', dolly on 'tops.'); 4 sfx dropped |
| 3 | PASS | - | catch camera changed to 585,985 at 1.15x so both specs sit clear of the board and nothing is cropped |
