# QA report: notes-to-lesson-in-minutes

**Result: FAIL** (round 5; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T22:07Z

Failing:
- ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671
- length 25-60 s: 23.13 s

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 23.13 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.03 s (from 4.67 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.03 s) |
| WARN | beats >= 0.25 s apart | 0.00/0.17 s; 3.87/4.10 s; 8.07/8.20 s; 9.00/9.23 s; 12.43/12.63 s; 15.27/15.37 s; 16.57/16.77 s |
| PASS | visual change before 0.5 s | at 0.17 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 8 words: "Your notes can teach you like a class." |
| PASS | hook payload word by 1.2 s | "notes" at 0.24 s |
| FAIL | ends 0.2 s after the last word | video 694 frames, last word ends 22.16 s -> expected 671 |
| FAIL | length 25-60 s | 23.13 s |
| WARN | sfx no denser than 1 per 1.5 s | 12 sfx requested, 2 closer than 1.5 s (the mixer drops those); ~1 per 1.9 s |
| PASS | layout: mascot | off for this video |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | no running index in this video |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -23.26 LUFS, music stem -43.26 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| WARN | extra duck on key lines | 0 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 11 sfx: whoosh@2.4s, whoosh@4.1s, pop@5.7s, pop@8.2s, whoosh@10.433s, whoosh@12.433s, pop@14.433s, whoosh@16.567s, pop@18.3s, whoosh@20.9s, pop@22.6s |
| PASS | final loudness about -14 LUFS | -14.29 LUFS integrated, true peak -1.94 dBTP |
| PASS | true peak below -1 dBTP | -1.94 dBTP |

## 4. Stills (48 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is already the bursting lime logo (motion and light from frame 0, no title card), and by 2.4 s "Bad test?" cuts to a failed test with a 38/100 circled in red.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 is the spool logo bursting with lime rays on the dark stage. The caption "Your" is in the band. |
| 01_t0.17_shot-s0-studio.png | 0.17 s | PASS | PASS: the burst grows and the rays read clearly. |
| 02_t0.33_beat-s0.0-burstlandsapprises.png | 0.33 s | PASS | PASS: a shockwave ring and the app window rise tilted under the burst. "notes" is boxed. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: the app flattens and sparks drift. The logo is still readable. |
| 04_t0.60_shot-s1-studio.png | 0.60 s | PASS | PASS: the burst shrinks into the reel player inside the Unspool app (sidebar, Up next, quick-check chip). |
| 05_t1.00_1.0s.png | 1.00 s | PASS | PASS: the equation header writes itself and the player is clean. |
| 06_t1.47_beat-s1.0-Mayapops.png | 1.47 s | PASS | PASS: Maya pops in with overshoot. "Light is the fuel." caption inside the reel; Up next items appear. |
| 07_t2.07_beat-s1.1-graphdraws.png | 2.07 s | PASS | PASS: the graph curve starts drawing. Up next list complete, nothing clipped in the square. |
| 08_t2.57_shot-s2-studio.png | 2.57 s | WARN: bright pixels at the left/right edge (4977): possible cut-off; bright pixels in the right IG column (29799) | PASS: whip: the app flies up with motion blur onto the dark desk with the test and a red pen (the blur is meant to be there, as in the reference). |
| 09_t3.10_shot-s3-studio.png | 3.10 s | PASS | PASS: top-down test close-up: "Cell energy", Maya's four wrong answers, red pen. Score 100/100 before marking. |
| 10_t3.57_beat-s3.0-Xmarks.png | 3.57 s | PASS | PASS: X marks land, the score rolls down (47/100 mid-roll) and the pen sweeps. |
| 11_t4.03_beat-s3.1-circle.png | 4.03 s | PASS | PASS: the score lands on 38/100 with a red circle. The source footnote is shown in the bottom band, below the action. |
| 12_t4.27_shot-s4-studio.png | 4.27 s | PASS | PASS: whip up (blur) toward the insights header, as the reference beat does. |
| 13_t4.83_beat-s4.0-counterslamsin.png | 4.83 s | WARN: bright pixels in the right IG column (207) | PASS: the Locker Slam insights header (795 likes, 30 comments, 15 shares, 13 Dec 2026). The counter slams in mid-roll with motion blur. Source: Instagram views via Ayrshare. |
| 14_t5.87_beat-s4.1-61653locksringflash.png | 5.87 s | PASS | PASS: 61,653 locks with a ring flash and sparkles. "views on our Locker Slam reel" is readable. |
| 15_t6.17_beat-s4.2-countershrinks.png | 6.17 s | PASS | PASS: the counter settles and shrinks toward the header. The test shows underneath. |
| 16_t6.70_shot-s5-studio.png | 6.70 s | PASS | PASS: whip down (blur) back onto the test. |
| 17_t7.10_shot-s6-studio.png | 7.10 s | PASS | PASS: the notes page slides up over the test, still tilted and blurred, as the reference's slide-in does. |
| 18_t7.63_beat-s6.0-highlightersweep.png | 7.63 s | PASS | PASS: page "4.2 How cells make energy". The butter highlighter sweeps the definition and the text is readable. |
| 19_t8.23_shot-s7-studio.png | 8.23 s | WARN: bright pixels in the right IG column (418) | PASS: viewfinder corners with the shutter flash over the page (the snap beat from brand/ads rule 4). |
| 20_t8.37_beat-s7.0-shutterflash.png | 8.37 s | PASS | PASS: the photo flies into the Unspool studio over the shutter button. |
| 21_t9.17_beat-s7.1-cursorclicks.png | 9.17 s | WARN: bright pixels in the right IG column (591) | PASS: studio composer: "Good evening", "Snap your notes, or upload a document.", the notes-photo.jpg chip, and the cursor clicks send with a ripple. |
| 22_t9.40_shot-s7b-studio.png | 9.40 s | PASS | PASS: the "Unspooling" card with a time-lapse clock ("minutes, not hours") and the app's real photo steps. |
| 23_t10.17_beat-s7b.0-reelslistbuilds.png | 10.17 s | PASS | PASS: steps tick and YOUR REELS fills in (1 Why cells need energy, 2 Light reactions). |
| 24_t10.60_shot-s8-studio.png | 10.60 s | WARN: bright pixels at the left/right edge (95): possible cut-off; bright pixels in the right IG column (1064) | PASS: reel cards peel into a 3D arc above the fading Unspooling card. |
| 25_t11.13_beat-s8.0-pushintoreel1.png | 11.13 s | WARN: bright pixels at the left/right edge (136): possible cut-off; bright pixels in the right IG column (545) | PASS: the arc spins and the camera pushes into reel 1 (lime outline, Maya). |
| 26_t11.63_shot-s9-studio.png | 11.63 s | PASS | PASS: reel 1 big: equation, graph, Maya, "Light is the fuel.", action rail. |
| 27_t12.17_beat-s9.0-slidetothecaption.png | 12.17 s | PASS | PASS: the camera slides down and in toward the reel. |
| 28_t12.60_shot-s10-studio.png | 12.60 s | PASS | PASS: zoom-whip (blur) into the equation header. |
| 29_t12.80_beat-s10.0-termsboxonebyone.png | 12.80 s | WARN: bright pixels at the left/right edge (96): possible cut-off; bright pixels in the right IG column (1120) | PASS: "6CO2" is boxed with a "carbon dioxide" label. The camera pans term by term. |
| 30_t13.47_shot-s11-studio.png | 13.47 s | WARN: bright pixels in the right IG column (897) | PASS: hard cut to the graph phase, with the full equation on top. The curve is about to draw. |
| 31_t14.20_beat-s11.0-levelsofflabel.png | 14.20 s | WARN: bright pixels at the left/right edge (559): possible cut-off | PASS: the curve has drawn, with a "levels off: light-saturated" label and sparks at the plateau. |
| 32_t14.60_shot-s12-studio.png | 14.60 s | WARN: bright pixels at the left/right edge (347): possible cut-off | PASS: zoom out with sparks into the nudge. Busy and blurred on purpose (the reference's zoom + sparks beat). One frame only. |
| 33_t15.43_beat-s12.0-tapShare.png | 15.43 s | PASS | PASS: the "Know someone studying this?" nudge is tapped (cursor ripple) and the share sheet rises. |
| 34_t15.53_shot-s13-studio.png | 15.53 s | PASS | PASS: "Share this reel" sheet with the Copy link button. |
| 35_t16.13_beat-s13.0-Copiedlink.png | 16.13 s | PASS | PASS: "Copied link" with Messages, WhatsApp, Email and LinkedIn icons. |
| 36_t16.73_shot-s14-studio.png | 16.73 s | PASS | PASS: the whip-out white flash (2 frames, as in the reference's flash cut). |
| 37_t16.93_shot-s15-studio.png | 16.93 s | PASS | PASS: back in the app, with reel 1 in the player. |
| 38_t17.43_beat-s15.0-quizcardin.png | 17.43 s | PASS | PASS: the Quick check card rises over the reel: "In photosynthesis, where does the oxygen come from?" A/B/C. |
| 39_t18.17_beat-s15.1-tapWater.png | 18.17 s | WARN: bright pixels at the left/right edge (131): possible cut-off; bright pixels in the right IG column (1229) | PASS: the camera is pushed in and the cursor taps Water. The Up next column is cut at the right edge by the push-in, on purpose. |
| 40_t18.47_beat-s15.2-Correctconfetti.png | 18.47 s | WARN: bright pixels at the left/right edge (550): possible cut-off; bright pixels in the right IG column (4103) | PASS: "Correct" with confetti and the explanation starting. |
| 41_t18.80_shot-s16-studio.png | 18.80 s | WARN: bright pixels at the left/right edge (447): possible cut-off; bright pixels in the right IG column (4045) | PASS: tilt beat: the explanation types out. |
| 42_t19.57_beat-s16.0-whytyping.png | 19.57 s | WARN: bright pixels at the left/right edge (556): possible cut-off; bright pixels in the right IG column (4160) | PASS: "+1 Light splits water, and that is where the oxygen comes from." is readable. |
| 43_t20.37_beat-s16.1-Upnext.png | 20.37 s | WARN: bright pixels at the left/right edge (661): possible cut-off; bright pixels in the right IG column (5695) | PASS: the Up next card slides in at the bottom right. |
| 44_t21.07_shot-s17-studio.png | 21.07 s | PASS | PASS: the app pulls back and the comments sheet rises with the pinned "try it free at unspool.cc". |
| 45_t22.07_beat-s17.0-pinnedunspoolccglows.png | 22.07 s | PASS | PASS: the pinned comment glows. Three short comments (anonymised as user_1..3) are readable. |
| 46_t22.77_shot-s18-studio.png | 22.77 s | PASS | PASS: the end card pops: logo, "unspool.cc", "notes -> reels -> quick checks". |
| 47_t23.10_last.png | 23.10 s | PASS | PASS: the end card holds with sparkles. unspool.cc is the last thing on screen. |

### Visual review notes

Every still in frames/ and all six contact sheets looked at by hand (no Claude key). Timing is matched cut for cut to the owner's reference (notes.md); nothing in a frame comes from it. The bright-pixel WARNs in the IG column and at the edges are the app window and the 3D card arc while the camera is pushed in. They sit outside the centred square, which holds the action, and they never cover a caption or a key UI element.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671; length 25-60 s: 23.13 s; pixel check FAIL on a still | - |
| 2 | FAIL | ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671; length 25-60 s: 23.13 s | - |
| 3 | FAIL | ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671; length 25-60 s: 23.13 s | - |
| 4 | FAIL | ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671; length 25-60 s: 23.13 s | - |
| 5 | FAIL | ends 0.2 s after the last word: video 694 frames, last word ends 22.16 s -> expected 671; length 25-60 s: 23.13 s | - |
