# QA report: why-you-forget-most-of-what-you-study

**Result: PASS** (round 2; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T00:27Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 35.70 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.50 s (from 16.43 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.50 s) |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 6 words: "A day later, two-thirds is gone." |
| PASS | hook payload word by 1.2 s | "two-thirds" at 0.97 s |
| PASS | ends 0.2 s after the last word | video 1071 frames, last word ends 35.48 s -> expected 1071 |
| PASS | length 30-60 s | 35.70 s |
| PASS | sfx no denser than 1 per 1.5 s | 13 sfx requested; ~1 per 2.7 s |
| PASS | layout: mascot poses exist | 23 cue(s); poses: point, shrug, count-1, thumbs-up, stop, point-up, count-4, facepalm, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | 2 indexed item(s): 01 spacing, 02 testing |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.27 LUFS, music stem -45.27 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 4 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 13 sfx: pop@0.967s, pop@4.033s, whoosh@8.133s, pop@11.633s, whoosh@13.633s, pop@16.433s, whoosh@19.867s, click@21.967s, pop@24.067s, pop@28.133s, whoosh@31.533s, click@33.1s, pop@34.7s |
| PASS | final loudness about -14 LUFS | -14.76 LUFS integrated, true peak -2.31 dBTP |
| PASS | true peak below -1 dBTP | -2.31 dBTP |

## 4. Stills (51 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is already moving (the ring counting to 66%) with "A" on screen and Spool pointing at it; "two-thirds" is boxed by 1.0 s.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 already shows the gold ring counting with the first caption word "A" and Spool pointing at it. Not blank. |
| 01_t0.17_shot-s1-stat.png | 0.17 s | PASS | PASS: count rising; "A" grey, "day" white; Spool's pointing hand clear of everything. |
| 02_t0.43_beat-s1.0-leader0.png | 0.43 s | PASS | PASS: 66%; the leader starts drawing from the ring. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: "1 DAY LATER" label inside the left margin. |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: ring turned red on "two-thirds" (boxed, with its brain icon); hook payload on screen by 1.0 s. |
| 05_t1.13_beat-s1.1-colorloss.png | 1.13 s | PASS | PASS: same, punch settled. |
| 06_t1.83_beat-s1.2-label.png | 1.83 s | PASS | PASS: "FORGOTTEN" under the number; caption "gone."; Spool shrugs. |
| 07_t2.47_shot-s2-portrait.png | 2.47 s | PASS | PASS: pan-right lands on the Ebbinghaus portrait; Spool shrugs; caption "Ebbinghaus". |
| 08_t3.10_mascot-m2-point.png | 3.10 s | PASS | PASS: Spool points at the portrait; "measured" grey, "it" white. |
| 09_t3.53_beat-s2.0-leader0.png | 3.53 s | PASS | PASS: leader starting from the portrait edge; caption "himself". |
| 10_t4.20_beat-s2.1-year.png | 4.20 s | PASS | PASS: "THE ONLY SUBJECT / HIMSELF" sits above its elbow (checked full size: the line does not cross the text); "1880s" badge and boxed "1880s." caption agree. |
| 11_t5.17_shot-s3-syllables.png | 5.17 s | PASS | PASS: syllable cards sliding in; caption "He". |
| 12_t5.80_beat-s3.0-label.png | 5.80 s | PASS | PASS: card grid; leader starting; Spool shrugs (not over anything). |
| 13_t7.00_beat-s3.1-timer.png | 7.00 s | PASS | PASS: "NONSENSE SYLLABLES / 13 PER ROW" and the timer row "TIME TO RELEARN" clear of the grid. |
| 14_t8.30_shot-s4-curve.png | 8.30 s | PASS | PASS: curve axes drawing; caption "The steepest". |
| 15_t8.80_beat-s4.0-zone2.png | 8.80 s | PASS | PASS: red first-hour zone on the curve; "drop?" white. |
| 16_t9.70_beat-s4.1-mark2.png | 9.70 s | PASS | PASS: mark at the 1-hour point; caption "The very first". |
| 17_t10.90_shot-s5-curve.png | 10.90 s | PASS | PASS: pan-right to the replication curve; "2015," boxed (number in gold). |
| 18_t11.80_beat-s5.0-stamp.png | 11.80 s | PASS | PASS: "REPLICATED 2015 · 70 HOURS" stamp clear of the curve and inside the margin; "replication" boxed with its flask icon. |
| 19_t12.80_beat-s5.1-trace.png | 12.80 s | PASS | PASS: gold trace over the curve; Spool's thumbs-up in its corner. |
| 20_t13.80_shot-s6-exploded.png | 13.80 s | PASS | PASS: dolly-in to the stacked STUDY slabs; caption "The fix"; Spool thumbs-up. |
| 21_t14.37_beat-s6.0-drop3.png | 14.37 s | PASS | PASS: the grey "+ MORE" slab drops in tipped; Spool stop-hand on "more". |
| 22_t14.73_beat-s6.1-cross3.png | 14.73 s | PASS | PASS: red cross on "+ MORE" on "hours."; inside the margin. |
| 23_t15.57_beat-s6.2-burst.png | 15.57 s | PASS | PASS: slabs mid-burst (they overlap for a few frames; frames 480-490 from final.mp4 show three separate STUDY slabs), "+ MORE" flying off top-right and fading with its cross; pill "01 Spacing" with its leader; "spacing." boxed. |
| 24_t16.33_shot-s7-bars.png | 16.33 s | PASS | PASS: pan-down: the last STUDY slab leaves through the top edge while the bars arrive (motion, gone within frames); caption "Across". |
| 25_t16.60_beat-s7.0-show0.png | 16.60 s | PASS | PASS: spec callout "254 studies › average recall, same study time" pops top-left, clear of the bars. |
| 26_t18.10_beat-s7.1-bar1.png | 18.10 s | PASS | PASS: SPACED bar mid count-up (settles at 47.3%). |
| 27_t19.23_beat-s7.2-bar0.png | 19.23 s | PASS | PASS: CRAMMED bar mid count-up (reads 30.9 here; final.mp4 at 19.7 s shows it settled at 36.7%, as research.md); "cramming." boxed. |
| 28_t20.03_shot-s8-split.png | 20.03 s | PASS | PASS: slide-left: REREAD card drawing on; caption "Then". |
| 29_t20.37_mascot-m12-stop.png | 20.37 s | PASS | PASS: Spool stop-hand on "stop"; card clear. |
| 30_t20.60_beat-s8.0-verdictleft.png | 20.60 s | PASS | PASS: red cross on REREAD on "rereading." (boxed, with its book icon); the dimmed card stays readable. |
| 31_t21.47_beat-s8.1-right.png | 21.47 s | PASS | PASS: SELF-TEST card and pill "02 Testing" under it; right card edge at x 920, clear of the IG column; "Test" boxed. |
| 32_t22.13_beat-s8.3-verdictright.png | 22.13 s | PASS | PASS: green check on SELF-TEST on "instead."; Spool thumbs-up. |
| 33_t22.83_shot-s9-bars.png | 22.83 s | PASS | PASS: pan-right to the empty week-later chart; Spool thumbs-up. |
| 34_t23.60_mascot-m14-point.png | 23.60 s | PASS | PASS: Spool points; caption "testers". |
| 35_t24.23_beat-s9.0-bar1.png | 24.23 s | PASS | PASS: TESTERS bar rising (51% mid-count, settles at 61%); "61%." boxed in gold. |
| 36_t25.47_beat-s9.1-bar0.png | 25.47 s | PASS | PASS: REREADERS bar mid-count; caption "Rereaders,". |
| 37_t26.30_beat-s9.2-win1.png | 26.30 s | PASS | PASS: 40% vs 61% with the win check over TESTERS; "40%." boxed. |
| 38_t27.27_shot-s10-stat.png | 27.27 s | PASS | PASS: ring at 1x before the count; caption "Rereaders". |
| 39_t28.30_beat-s10.0-count.png | 28.30 s | PASS | PASS: counting (3x); "four" boxed; Spool count-4. |
| 40_t28.90_beat-s10.1-leader0.png | 28.90 s | PASS | PASS: 4x "AS MANY READS"; the leader now drops straight down from the ring (round 1 had the label crossing the ring); final.mp4 at 29.5 s shows "14.2 READS / VS 3.4 FOR TESTERS" below the ring, clear of it. |
| 41_t29.63_shot-s11-kinetic.png | 29.63 s | PASS | PASS: "THE TWIST" kinetic title; Spool shrugs; "twist?" boxed. |
| 42_t30.30_shot-s12-bars.png | 30.30 s | PASS | PASS: confidence chart, TESTERS bar mid-count; caption "They felt". |
| 43_t30.77_beat-s12.0-bar1.png | 30.77 s | PASS | PASS: both bars mid-count (final.mp4 at 31.4 s: 4.0 vs 4.8, as research.md); "confident." boxed; Spool facepalm, in its corner. |
| 44_t31.70_shot-s13-cta.png | 31.70 s | PASS | PASS: phone drawing on; "Unspool" boxed; Spool waves. |
| 45_t32.23_beat-s13.0-url.png | 32.23 s | PASS | PASS: "unspool.cc" under the phone, above the bottom safe zone. |
| 46_t32.63_beat-s13.1-card.png | 32.63 s | PASS | PASS: quiz card readable; caption "your notes into". |
| 47_t33.27_beat-s13.2-select1.png | 33.27 s | PASS | PASS: correct answer selected with a check; "quizzes." boxed with its icon; Spool thumbs-up. |
| 48_t34.10_shot-s14-stat.png | 34.10 s | PASS | PASS: dolly-out back to the gold ring (the phone blurred behind it for a few frames: depth of field); caption "Skip". |
| 49_t34.87_beat-s14.0-leader0.png | 34.87 s | PASS | PASS: 66% FORGOTTEN, leader drawing; "day" boxed. |
| 50_t35.67_last.png | 35.67 s | PASS | PASS: same picture as frame 0 ("1 DAY LATER", gold ring): the loop back to the hook is seamless. |

### Visual review notes

Reviewed by eye (Claude Code in the build session, no API key), against rules/qa.md section 2 and the reference-#2 checks:
the contact sheets with the red safe-zone lines, plus full-size crops of the leader labels, the spec callout, the split
verdicts and the exploded shot, and extra frames from final.mp4 between stills (the s6 burst settling, the s10 leader
fully drawn, the s12 bars settled). Checked on every still: no text in the top 250 or bottom 400 px apart from the
mascot; captions build word by word with past words grey and spelled as in script.md; the selection box only on key
words; the mascot never covers captions, labels, callouts or the focal point (it stays in its bottom-left corner);
nothing in the right-hand Instagram column; index numbers agree (01 Spacing, 02 Testing); nothing cut off; no blanks.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | pixel check FAIL on a still | reference #2 rebuild: Spool mascot, build-up captions, exploded spacing shot, spec callout, verdict circles, 6 camera moves |
| 2 | PASS | - | QA mascot zone covers the full reach (pointing hand, shoes); s10 leader moved below the ring so it no longer crosses it |
