# QA report: why-one-chip-laptops-are-fast

**Result: FAIL** (round 4; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T04:08Z

Failing:
- first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?"

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 39.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.50 s (from 2.07 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.50 s) |
| WARN | beats >= 0.25 s apart | 3.57/3.70 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| FAIL | first line 8 words or fewer | 9 words: "Why can a 16-gig laptop beat a 32-gig one?" |
| PASS | hook payload word by 1.2 s | "16-gig" at 0.56 s |
| PASS | ends 0.2 s after the last word | video 1173 frames, last word ends 38.88 s -> expected 1173 |
| PASS | length 25-60 s | 39.10 s |
| WARN | sfx no denser than 1 per 1.5 s | 12 sfx requested, 1 closer than 1.5 s (the mixer drops those); ~1 per 3.3 s |
| PASS | layout: mascot poses exist | 18 cue(s); poses: off, point-right, thumbs-up, count-1, count-2, count-3, point, stop, point-up, facepalm, hands-together, shrug, wave |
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
| PASS | music 18-22 dB under voice | voice -25.69 LUFS, music stem -45.69 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 11 sfx: pop@1.733s, whoosh@3.567s, pop@5.567s, pop@12.867s, pop@19.6s, whoosh@24.133s, pop@28s, whoosh@29.9s, whoosh@32.5s, click@35.933s, whoosh@37.433s |
| PASS | final loudness about -14 LUFS | -15.03 LUFS integrated, true peak -1.64 dBTP |
| PASS | true peak below -1 dBTP | -1.64 dBTP |

## 4. Stills (56 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **not stated**

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 is the contest: two plain, unbranded laptops side by side, '16 GB' (smaller, left) and '32 GB', each with one big % (green / red) at 0 and an empty bar; caption 'Why'; Spool off; footnote 'Illustration · PCI-SIG · NVIDIA RTX 5060 Laptop · Apple M5'. One thing to read per laptop. |
| 01_t0.17_shot-s1-race.png | 0.17 s | PASS | PASS: race about to start; nothing else on screen. |
| 02_t0.43_beat-s1.0-go.png | 0.43 s | PASS | PASS: race starts on 'can' (0.28 s): 11% vs 4%, bars moving. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: 0.5 s: 15% vs 5%; the green side pulls away. |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: payload '16-gig' in the caption (0.56 s) while the counters read 50% vs 17%. |
| 05_t1.90_beat-s1.1-win.png | 1.90 s | PASS | PASS: on 'beat' the 16 GB laptop hits 100% with a green glow and pop; the 32 GB one is at 39% (2.8x, research.md 6). |
| 06_t2.23_beat-s1.2-mark.png | 2.23 s | PASS | PASS: '32-gig' keyword box; the loser keeps climbing (47%); the answer is withheld (no parts, no labels). |
| 07_t3.73_shot-s2-exploded.png | 3.73 s | PASS | PASS: cut to the explanation on 'The one-chip': the merged one-chip board with its 'One-chip laptop' pill; Spool back, pointing. |
| 08_t3.87_beat-s2.0-setpulse110.png | 3.87 s | PASS | PASS: data pulses on the one-chip board (fills the gap after the cut). |
| 09_t5.33_beat-s2.1-setshared110.png | 5.33 s | PASS | PASS: shared pool lights on 'shared'. |
| 10_t5.73_beat-s2.2-show1.png | 5.73 s | PASS | PASS: '16 GB · one shared pool' spec on '16-gig'. |
| 11_t6.43_beat-s2.3-setread112.png | 6.43 s | PASS | PASS: page over the pool on 'pool.'. |
| 12_t7.13_shot-s3-exploded.png | 7.13 s | PASS | PASS: cut inside the PC: whole board, footnote 'Illustration'. |
| 13_t8.47_beat-s3.0-show0.png | 8.47 s | PASS | PASS: 01 Processor · the thinker; camera on the socket. |
| 14_t9.07_beat-s3.4-cam4061000142.png | 9.07 s | PASS | PASS: push in on 'processor,'. |
| 15_t10.07_beat-s3.5-setcpu0558.png | 10.07 s | PASS | PASS: CPU glow settles on 'thinker.'. |
| 16_t10.90_beat-s3.6-hide0.png | 10.90 s | PASS | PASS: 02 Graphics card · its own locker; card with bracket. |
| 17_t11.80_beat-s3.11-setgpu18.png | 11.80 s | PASS | PASS: GPU package glows on 'card,'. |
| 18_t13.03_beat-s3.12-setvram18.png | 13.03 s | PASS | PASS: locker glow on 'locker.' and the '8 GB · the graphics card's own' spec bottom-left (moved here from the old hook), clear of the card and the mascot. |
| 19_t13.73_beat-s3.14-hide1.png | 13.73 s | PASS | PASS: 03 RAM · the main library. |
| 20_t14.37_beat-s3.20-setram068.png | 14.37 s | PASS | PASS: RAM glow on 'RAM,'. |
| 21_t15.33_beat-s3.22-setram18.png | 15.33 s | PASS | PASS: push on 'library.'. |
| 22_t16.23_beat-s3.24-hide2.png | 16.23 s | PASS | PASS: pull back on 'work'. |
| 23_t17.60_beat-s3.28-setcopy110.png | 17.60 s | PASS | PASS: photocopies leave the RAM on 'photocopied'. |
| 24_t18.67_beat-s3.29-cam530108014.png | 18.67 s | WARN: bright pixels at the left/right edge (71): possible cut-off | PASS: camera on the narrow lane; rings. |
| 25_t19.03_beat-s3.31-show11.png | 19.03 s | PASS | PASS: 'The hallway · PCIe' pill; copies queued. |
| 26_t19.77_beat-s3.32-show3.png | 19.77 s | WARN: bright pixels in the right IG column (167) | PASS: '64 GB/s' spec, clear of the board. |
| 27_t21.10_beat-s3.35-cam530990122.png | 21.10 s | WARN: bright pixels in the right IG column (174) | PASS: dolly on 'tops.'. |
| 28_t22.17_beat-s3.36-setheat110.png | 22.17 s | WARN: bright pixels in the right IG column (183) | PASS: heat wisps on 'copy'. |
| 29_t22.63_beat-s3.37-show4.png | 22.63 s | WARN: bright pixels in the right IG column (185) | PASS: '640 pJ' spec beside 64 GB/s. |
| 30_t23.20_mascot-m9-facepalm.png | 23.20 s | WARN: bright pixels in the right IG column (175) | PASS: Spool facepalm. |
| 31_t23.77_beat-s3.38-hide3.png | 23.77 s | WARN: bright pixels in the right IG column (197) | PASS: specs leave on 'One'. |
| 32_t24.30_beat-s3.42-setmerge130.png | 24.30 s | PASS | PASS: merge on 'packs'. |
| 33_t25.23_beat-s3.45-show5.png | 25.23 s | PASS | PASS: 'Processor' pill. |
| 34_t25.53_beat-s3.46-show6.png | 25.53 s | PASS | PASS: 'Graphics' pill. |
| 35_t25.80_beat-s3.47-show7.png | 25.80 s | PASS | PASS: 'Memory' pill: all three side by side. |
| 36_t26.53_beat-s3.48-setshared110.png | 26.53 s | PASS | PASS: shared pool on 'shared'. |
| 37_t26.90_beat-s3.52-show8.png | 26.90 s | PASS | PASS: 'One shared pool' pill. |
| 38_t27.63_beat-s3.53-setread112.png | 27.63 s | PASS | PASS: page and read beams on 'Both'. |
| 39_t28.17_beat-s3.55-show9.png | 28.17 s | PASS | PASS: green check on 'same'. |
| 40_t28.90_beat-s3.56-hide8.png | 28.90 s | PASS | PASS: check holds on 'no'. |
| 41_t30.07_shot-s4-exploded.png | 30.07 s | PASS | PASS: dolly-out for the catch; Spool shrugs. |
| 42_t30.70_beat-s4.0-focus6.png | 30.70 s | PASS | PASS: camera on the card. |
| 43_t31.13_beat-s4.1-setvram18.png | 31.13 s | PASS | PASS: '384 GB/s' spec. |
| 44_t31.63_beat-s4.3-show1.png | 31.63 s | PASS | PASS: '153 GB/s' spec beside it. |
| 45_t31.97_beat-s4.4-cam585985115.png | 31.97 s | PASS | PASS: catch camera settles; specs clear of the board. |
| 46_t32.67_shot-s5-unspool.png | 32.67 s | PASS | PASS: CTA phone slides up on 'Unspool'. |
| 47_t33.33_beat-s5.0-ui1.png | 33.33 s | PASS | PASS: notes card on 'turns'. |
| 48_t34.03_beat-s5.1-ui2.png | 34.03 s | PASS | PASS: notes become the reel on 'into'. |
| 49_t35.00_beat-s5.2-ui3.png | 35.00 s | PASS | PASS: quiz card on 'quizzes.'. |
| 50_t36.10_beat-s5.3-ui4.png | 36.10 s | PASS | PASS: held CTA: 'One shared memory' picked. |
| 51_t36.67_beat-s5.4-ui4.png | 36.67 s | PASS | PASS: hold continues; caption 'then quizzes.'. |
| 52_t37.60_shot-s6-race.png | 37.60 s | PASS | PASS: loop: back to the start line on 'So,': both laptops at 0% (the phone fades out for a few frames, motion only). |
| 53_t38.00_beat-s6.0-mark.png | 38.00 s | PASS | PASS: 'back to': same start line as frame 0. |
| 54_t38.43_beat-s6.1-mark.png | 38.43 s | PASS | PASS: 'PC...': Spool sinks out of frame so the last frame matches frame 0. |
| 55_t39.07_last.png | 39.07 s | PASS | PASS: last frame: both laptops at 0%, Spool off, identical to frame 0, so the loop is seamless. |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key). Round 4 replaces the hook (owner request 2026-12-13, hook.md 'The contest hook'); the rest is the round-3 video shifted by the new first line.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL (visual review by hand) | burns energy.: 64 GB/s and 640 pJ specs sit on top of the RAM under the 1.4x hallway zoom; CTA phone small (1.0x) for the held CTA; 4 gaps over 1.5 s with no new beat (7.8-10.2, 10.2-12.4, 13.1-14.7, 19.1-21.5 s); 16 sfx, 5 closer than 1.5 s | first render |
| 2 | FAIL (visual review by hand) | faster.: 153/384 GB/s specs overlap the RAM top and the board is cropped at the left edge under the catch camera | camera pulls back to 1.15x on '64' so the specs clear the board; phone 1.2x; new beats (cam push on 'processor,', CPU glow on 'thinker.', GPU glow on 'card,', RAM glow on 'RAM,', push on 'library.', dolly on 'tops.'); 4 sfx dropped |
| 3 | PASS | - | catch camera changed to 585,985 at 1.15x so both specs sit clear of the board and nothing is cropped |
| 4 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | new contest hook: two laptops race (16 GB one-chip wins, illustration from research.md 6), new hook line 'Why can a 16-gig laptop beat a 32-gig one?' (one new take for that line; old first sentence cut between sentences), Spool off in the hook, race at 0% as the loop shot, 8 GB spec moved to the locker line |
