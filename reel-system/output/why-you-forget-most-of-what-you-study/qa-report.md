# QA report: why-you-forget-most-of-what-you-study

**Result: PASS** (round 4; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-12T22:53Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 35.70 s |

## 2. Timing (shots.json vs words.json)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest gap 1.40 s (from 22.67 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 6 words: "A day later, two-thirds is gone." |
| PASS | hook payload word by 1.2 s | "two-thirds" at 0.97 s |
| PASS | ends 0.2 s after the last word | video 1071 frames, last word ends 35.48 s -> expected 1071 |
| PASS | length 30-60 s | 35.70 s |
| PASS | sfx no denser than 1 per 1.5 s | 12 sfx requested; ~1 per 3.0 s |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.27 LUFS, music stem -45.27 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 4 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 12 sfx: pop@0.967s, pop@4.033s, whoosh@8.133s, pop@11.633s, pop@15.4s, whoosh@20.1s, click@21.967s, pop@24.067s, pop@28.133s, whoosh@31.533s, click@33.1s, pop@34.7s |
| PASS | final loudness about -14 LUFS | -14.78 LUFS integrated, true peak -2.66 dBTP |
| PASS | true peak below -1 dBTP | -2.66 dBTP |

## 4. Stills (47 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 already shows a moving gold 61% ring counting up, with "A day later," in the caption box. Nothing is blank or still at the start.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 already shows the gold ring counting (61%) with the caption "A day later,". Not blank. |
| 01_t0.17_shot-s1-stat.png | 0.17 s | PASS | PASS: count at 65%; the selection box is on "day". |
| 02_t0.43_beat-s1.0-leader0.png | 0.43 s | PASS | PASS: 66%; the leader line starts drawing from the ring. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: "1 DAY LATER" label inside the left margin. |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: the ring has turned red (loss) on "two-thirds", which has its brain icon. The hook payload is on screen by 1.0 s. |
| 05_t1.13_beat-s1.1-colorloss.png | 1.13 s | PASS | PASS: the punch-in is settled and the label is clear of the edge. |
| 06_t1.83_beat-s1.2-label.png | 1.83 s | PASS | PASS: "FORGOTTEN" under 66%; "gone." boxed. |
| 07_t2.47_shot-s2-portrait.png | 2.47 s | PASS | PASS: generic silhouette (no likeness); caption "Ebbinghaus". |
| 08_t3.53_beat-s2.0-leader0.png | 3.53 s | PASS | PASS: the leader draws; the name plate is clear of the footnote. |
| 09_t4.20_beat-s2.1-year.png | 4.20 s | PASS | PASS: "THE ONLY SUBJECT / HIMSELF" sits inside the margin with the line meeting it from below. The badge shows "1880s", matching the voice. |
| 10_t5.17_shot-s3-syllables.png | 5.17 s | PASS | PASS: DAX BOK ZUF tiles appearing. |
| 11_t5.80_beat-s3.0-label.png | 5.80 s | PASS | PASS: full 4x3 grid; the leader is drawing. |
| 12_t7.00_beat-s3.1-timer.png | 7.00 s | PASS | PASS: "NONSENSE SYLLABLES / 13 PER ROW" and "TIME TO RELEARN" are both readable and in margin. |
| 13_t8.30_shot-s4-curve.png | 8.30 s | PASS | PASS: the curve starts drawing from 100; axis and ticks are readable. |
| 14_t8.80_beat-s4.0-zone2.png | 8.80 s | PASS | PASS: the shaded zone marks the first hour. |
| 15_t9.70_beat-s4.1-mark2.png | 9.70 s | PASS | PASS: the 1-hour mark leader is drawing in red on "first", with time for the label before the cut. |
| 16_t10.90_shot-s5-curve.png | 10.90 s | PASS | PASS: the replication curve; footnote "Murre & Dros, 2015". |
| 17_t11.80_beat-s5.0-stamp.png | 11.80 s | PASS | PASS: "REPLICATED / 2015 · 70 HOURS" stamp, clear of the line and the edges. |
| 18_t12.80_beat-s5.1-trace.png | 12.80 s | PASS | PASS: the gold trace starts along the curve. |
| 19_t13.80_shot-s6-kinetic.png | 13.80 s | PASS | PASS: "THE FIX?" is on screen; the stray strike mark from round 1 is gone. |
| 20_t14.37_beat-s6.0-line1.png | 14.37 s | PASS | PASS: "MORE HOURS". |
| 21_t14.73_beat-s6.1-strike1.png | 14.73 s | PASS | PASS: the strike runs through "MORE HOURS". |
| 22_t15.57_beat-s6.2-line2.png | 15.57 s | PASS | PASS: "SPACING" in gold with the calendar icon, matching the caption icon. |
| 23_t16.33_shot-s7-bars.png | 16.33 s | PASS | PASS: axis, labels and empty bar slots are visible before the title; the frame is not empty. |
| 24_t16.73_beat-s7.0-title.png | 16.73 s | PASS | PASS: "254 STUDIES · AVERAGE RECALL". |
| 25_t18.10_beat-s7.1-bar1.png | 18.10 s | PASS | PASS: the Spaced bar grows (count-up in progress). |
| 26_t19.23_beat-s7.2-bar0.png | 19.23 s | PASS | PASS: Crammed counting up toward 37; Spaced at 47. |
| 27_t20.27_shot-s8-split.png | 20.27 s | PASS | PASS: the REREAD card with its icon drawing in. |
| 28_t21.47_beat-s8.0-right.png | 21.47 s | PASS | PASS: the TEST card is entering; both cards are inside the margins. |
| 29_t22.13_beat-s8.1-verdict.png | 22.13 s | PASS | PASS: a cross on REREAD and a check on TEST; REREAD is dimmed. |
| 30_t22.83_shot-s9-bars.png | 22.83 s | PASS | PASS: "RECALL 1 WEEK LATER" with empty slots. |
| 31_t24.23_beat-s9.0-bar1.png | 24.23 s | PASS | PASS: Testers counting up (51% shown 5 frames in; it settles on 61% within 0.6 s). |
| 32_t25.47_beat-s9.1-bar0.png | 25.47 s | PASS | PASS: Rereaders counting toward 40%. |
| 33_t26.30_beat-s9.2-win1.png | 26.30 s | PASS | PASS: a check above the Testers bar; 40% vs 61%. |
| 34_t27.27_shot-s10-stat.png | 27.27 s | PASS | PASS: the number is dimmed until its count beat. |
| 35_t28.30_beat-s10.0-count.png | 28.30 s | PASS | PASS: 3x counting toward 4x on "four". |
| 36_t28.90_beat-s10.1-leader0.png | 28.90 s | PASS | PASS: 4x with "AS MANY READS"; the leader is drawing. |
| 37_t29.63_shot-s11-kinetic.png | 29.63 s | PASS | PASS: "THE TWIST" in gold with the sparkle icon. |
| 38_t30.30_shot-s12-bars.png | 30.30 s | PASS | PASS: confidence bars; the sub-labels sit clear of the footnote after the round 3 fix. |
| 39_t30.77_beat-s12.0-bar1.png | 30.77 s | PASS | PASS: Rereaders growing (4.0 shown mid-count; it settles at 4.8). |
| 40_t31.70_shot-s13-cta.png | 31.70 s | PASS | PASS: a phone frame with the Unspool header. |
| 41_t32.23_beat-s13.0-url.png | 32.23 s | PASS | PASS: "unspool.cc" in gold under the phone. This is the one-line CTA. |
| 42_t32.63_beat-s13.1-card.png | 32.63 s | PASS | PASS: a quiz card built from this video's content; all text fits the card. |
| 43_t33.27_beat-s13.2-select1.png | 33.27 s | PASS | PASS: "How fast memory fades" selected with a check. |
| 44_t34.10_shot-s14-stat.png | 34.10 s | PASS | PASS: back to the hook ring (loop), counting. |
| 45_t34.87_beat-s14.0-leader0.png | 34.87 s | PASS | PASS: 66% FORGOTTEN; the leader rises vertically to its label (checked at full size). |
| 46_t35.67_last.png | 35.67 s | PASS | PASS: the last frame is 66% FORGOTTEN with "1 DAY LATER" and the caption "later...". It loops into frame 0's "A day later,". |

### Visual review notes

Reviewed by eye (Claude Code in the build session, no API key), against rules/qa.md, using the contact sheets with the
red safe-zone lines and full-size crops of the leader labels. Checked on every still: no text in the top 250 or bottom 400 px,
captions spelled as in script.md, nothing overlapping, nothing cut off, no blank frames.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | 1080x1920, 30 fps, H.264 yuv420p + AAC: 1080x1920, 30.000 fps, h264 yuvj420p, audio aac 48000 Hz 2ch, 35.70 s; visual (by eye): leader labels cut off at the frame edge ("1 DAY LATER", "THE ONLY SUBJECT"); red strike stub before the strike; 1-hour label barely visible before the cut; true peak -0.36 dBTP | - |
| 2 | FAIL | visual (by eye): badge read "1872s" mid-count; leader line crossed the "HIMSELF" sub-label; confidence-bar sub-labels overlapped the footnote; true peak -0.82 dBTP (WARN) | leader labels clamped inside the side margins; kinetic strike hidden until it starts; 1-hour mark moved to 'first'; exit fade 5 frames; bars without a beat shown from shot start; PNG frames + bt709 for true yuv420p; final gain + true-peak limiter |
| 3 | FAIL | visual (by eye): leader line still touched "HIMSELF" where the label had been pushed past its anchor | decade badge shown whole (no '1872s' mid-count); leader sub-labels sit above the leader line; bars with sub-labels raised clear of the footnote; limiter ceiling lowered for true peak |
| 4 | PASS | - | leader line meets the label from below when the label was pushed past its anchor (no line through 'HIMSELF') |
