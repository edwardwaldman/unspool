# QA report: how-do-people-yawn

**Result: PASS** (round 3; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T03:29Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 33.87 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.40 s (from 24.17 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 2.40 s) |
| WARN | beats >= 0.25 s apart | 2.27/2.30 s; 2.30/2.43 s; 2.93/3.03 s; 3.03/3.13 s; 3.43/3.47 s; 15.77/16.00 s; 19.93/20.10 s; 22.87/23.03 s; 28.53/28.77 s; 32.37/32.57 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 7 words: "Most people yawn just watching a yawn." |
| PASS | hook payload word by 1.2 s | "yawn" at 0.63 s |
| PASS | ends 0.2 s after the last word | video 1016 frames, last word ends 33.66 s -> expected 1016 |
| PASS | length 25-60 s | 33.87 s |
| WARN | sfx no denser than 1 per 1.5 s | 14 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 2.4 s |
| PASS | layout: mascot poses exist | 14 cue(s); poses: point, yawn, count-5, count-1, count-2, count-3, count-4, thumbs-up |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| WARN | layout: labels and callouts placed inside the safe area | s3 label "Jaw drops" [view 600,1090,1.3] moved 133 px |
| PASS | layout: index numbers consistent | 5 indexed item(s): 01 jaw drops, 02 throat widens, 03 ear tubes click, 04 peak stretch, 05 breath out |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -24.83 LUFS, music stem -44.83 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 11 sfx: pop@0.267s, whoosh@2.433s, whoosh@6.1s, pop@8.767s, click@11.3s, whoosh@15.767s, whoosh@18.367s, pop@23.033s, pop@26.567s, whoosh@28.767s, click@30.933s |
| PASS | final loudness about -14 LUFS | -14.91 LUFS integrated, true peak -2.6 dBTP |
| PASS | true peak below -1 dBTP | -2.6 dBTP |

## 4. Stills (56 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **not stated**

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 is a payload frame: the main head mid-yawn (jaw half open, eyes closing) facing two smaller watchers; caption 'Most' in the band, Spool pointing. Profile proportions per refs.md 'human head profile' (ear behind centre, between brow and nose base). |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | PASS: jaw opening further, eyes squeezing; nothing cut off. |
| 02_t0.43_beat-s1.2-show0.png | 0.43 s | PASS | PASS: ring markers pop on both watchers' eyes on 'people'. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: 0.5 s: the gape keeps widening (slow opening, Barbizet / Smith 1999). |
| 04_t0.80_beat-s1.3-show1.png | 0.80 s | PASS | PASS: 55% spec card lands on 'yawn' below the caption band, clear of the head; source footnote Provine, 1986 · 2005. |
| 05_t1.00_1.0s.png | 1.00 s | PASS | PASS: 1.0 s: full gape, brows lifted, eyes shut (Barbizet acme: eyelids close, brows lift). |
| 06_t1.50_beat-s1.5-setw1jaw124.png | 1.50 s | PASS | PASS: watcher 1 catches the yawn on 'watching' (mouth opens). |
| 07_t1.93_beat-s1.7-setw2jaw124.png | 1.93 s | PASS | PASS: watcher 2 catches it on 'yawn.'; Spool yawns with arms up. |
| 08_t2.43_beat-s1.9-setmainjaw0120.png | 2.43 s | PASS | PASS: main head closes; watchers start to fly off. |
| 09_t2.47_beat-s1.11-away1.png | 2.47 s | PASS | PASS: watchers leaving (soft blurred shapes at the left edge for a few frames: motion, not cut-off text). |
| 10_t2.60_shot-s2-exploded.png | 2.60 s | PASS | PASS: outside fades and the midsagittal section grows into place (`inside`); same outline, so nothing jumps. |
| 11_t3.10_beat-s2.1-label12.png | 3.10 s | PASS | PASS: labels 01-05 pop on one by one on 'moves, in' (01 Jaw drops). |
| 12_t3.20_beat-s2.2-label13.png | 3.20 s | PASS | PASS: 02 Throat widens. |
| 13_t3.30_beat-s2.3-label14.png | 3.30 s | PASS | PASS: 03 Ear tubes click. |
| 14_t3.60_beat-s2.4-label15.png | 3.60 s | PASS | PASS: 04 Peak stretch. |
| 15_t3.63_beat-s2.5-label16.png | 3.63 s | PASS | PASS: 05 Breath out: all five numbered stages placed on the section; indices consistent. |
| 16_t4.63_shot-s3-exploded.png | 4.63 s | PASS | PASS: walkthrough starts: camera eases onto the jaw; 01 label. |
| 17_t5.43_beat-s3.2-setjaw134.png | 5.43 s | PASS | PASS: jaw drops (skinned mandible, jaw ghost shows the closed position). |
| 18_t6.27_beat-s3.4-show0.png | 6.27 s | PASS | PASS: breath-in flow from the open mouth down through the throat into the trachea (refs: pharynx-airway 04, head-sagittal-section 10). |
| 19_t7.13_beat-s3.5-label12.png | 7.13 s | PASS | PASS: 02 Throat widens; camera on the throat. |
| 20_t7.73_beat-s3.7-setphx136.png | 7.73 s | PASS | PASS: throat widening: front wall moves forward, tongue and larynx drop (Barbizet radiographs: 3-4x, hyoid to C6-7). |
| 21_t8.93_beat-s3.8-show1.png | 8.93 s | PASS | PASS: '4x wider' callout below the caption band (round-1 collision fixed). |
| 22_t10.03_beat-s3.9-label13.png | 10.03 s | PASS | PASS: 03 Ear tubes click; full framing (round-2 push into the bottom zone removed). |
| 23_t10.73_beat-s3.13-setinset112.png | 10.73 s | PASS | PASS: ear inset 1.5x: canal, eardrum, ossicles, cochlea, tube sloping down to the throat; dashed leader to the tube opening behind the conchae (refs: TeachMeAnatomy, StatPearls, pharynx-airway 04). |
| 24_t11.47_beat-s3.14-settube18.png | 11.47 s | PASS | PASS: tube opens with click arcs on 'click' (sfx click). |
| 25_t12.33_shot-s4-exploded.png | 12.33 s | PASS | PASS: back outside (dolly-out), jaw still open; 04 Peak stretch. |
| 26_t13.17_beat-s4.1-setmus114.png | 13.17 s | PASS | PASS: x-ray muscles fade in: temporalis fan from behind the eye to above the ear, converging under the cheekbone arch; masseter over the ramus (refs: jaw-muscles, Kenhub, head-sagittal-section 11). |
| 27_t13.57_beat-s4.3-label3.png | 13.57 s | PASS | PASS: Temporalis and Masseter labels; nothing over the face. |
| 28_t14.13_beat-s4.4-seteyes110.png | 14.13 s | PASS | PASS: eyes squeeze shut, brows up, crow's feet. |
| 29_t15.43_beat-s4.6-label4.png | 15.43 s | PASS | PASS: 05 Breath out; 04 and the muscle labels leave. |
| 30_t15.93_beat-s4.11-show0.png | 15.93 s | PASS | PASS: breath-out flow leaves the mouth. |
| 31_t16.17_beat-s4.12-setjaw030.png | 16.17 s | PASS | PASS: jaw closing (faster than it opened). |
| 32_t17.07_beat-s4.15-show1.png | 17.07 s | PASS | PASS: '6 s, one yawn, on average' spec below the caption band. |
| 33_t18.53_shot-s5-exploded.png | 18.53 s | PASS | PASS: 'Why?': cut-away again, plain brain. |
| 34_t19.17_beat-s5.1-cam560100011.png | 19.17 s | PASS | PASS: thermal heat overlay on the brain (theory diagram, labelled as a theory in the voice). |
| 35_t20.10_beat-s5.2-label11.png | 20.10 s | PASS | PASS: Brain label, clear of the caption band. |
| 36_t20.27_beat-s5.3-focus5.png | 20.27 s | PASS | PASS: brain focus. |
| 37_t21.00_beat-s5.4-show0.png | 21.00 s | PASS | PASS: warm blood out: red/gold flow down the back of the neck. |
| 38_t21.87_beat-s5.5-show1.png | 21.87 s | PASS | PASS: cool blood in: blue flow up the front; cool front starts rising. |
| 39_t22.43_beat-s5.7-setheat01536.png | 22.43 s | PASS | PASS: brain cools to blue; whole head stays above the bottom safe zone (round-2 zoom fail fixed); mascot hidden in this shot so it never covers the neck. |
| 40_t23.03_shot-s6-bars.png | 23.03 s | PASS | PASS: bars: the warm/room bar grows on the shot word (round-1 empty first beat fixed); cold slot dashed. |
| 41_t23.20_beat-s6.1-show0.png | 23.20 s | PASS | PASS: snowflake glyph '4 °C pack' on 'pack'. |
| 42_t24.33_beat-s6.2-title.png | 24.33 s | PASS | PASS: title 'Yawned while watching yawns' on 'Contagious'. |
| 43_t25.77_mascot-m10-count4.png | 25.77 s | PASS | PASS: 41% held, Spool count gesture. |
| 44_t26.73_beat-s6.3-bar1.png | 26.73 s | PASS | PASS: cold bar grows to 9% on '9%.' (0-based axis, no truncation). |
| 45_t27.73_shot-s7-desk.png | 27.73 s | PASS | PASS: desk brand shot: phone fully below the caption band (round-1 overprint fixed), book moved out of the caption area. |
| 46_t28.20_beat-s7.0-uiphone1.png | 28.20 s | PASS | PASS: notes card (notes -> reel -> quiz, house CTA). |
| 47_t28.70_beat-s7.1-cam10001740102.png | 28.70 s | PASS | PASS: three note lines readable. |
| 48_t28.93_beat-s7.2-uiphone2.png | 28.93 s | PASS | PASS: the notes card grows into the reel card (reel chart shows this video's 41% / 9%). |
| 49_t29.93_beat-s7.3-uiphone3.png | 29.93 s | PASS | PASS: quiz card: 'What did a cold pack on the forehead do?' |
| 50_t31.10_beat-s7.4-uiphone4.png | 31.10 s | PASS | PASS: hold: caption cleared (captions.holdClear), 'Fewer yawns' checked in gold, 'Why: 41% fell to 9%'. |
| 51_t31.63_beat-s7.5-cam1000176011.png | 31.63 s | PASS | PASS: camera eases in on the answer through the hold. |
| 52_t32.53_shot-s8-exploded.png | 32.53 s | PASS | PASS: loop shot: back to the opening heads, mouth closed. |
| 53_t32.73_beat-s8.0-setmainjaw05530.png | 32.73 s | PASS | PASS: jaw starts to open again on 'watch'. |
| 54_t33.27_beat-s8.2-setmainbrow0512.png | 33.27 s | PASS | PASS: Spool yawns on 'yawn.' |
| 55_t33.83_last.png | 33.83 s | PASS | PASS: last frame: the head mid-way into the yawn of frame 0, so the loop reads; nothing cut off. |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key), and the subject art checked against refs.md (head sagittal section, pharynx airway, jaw muscles, person yawning, human head profile, ear and Eustachian tube, brain, thermal palette).

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS (visual review pending) | - | - |
| 3 | PASS | - | round 2: labels on time (own label beats), 4x callout below the captions, CTA phone framed below the caption band and captions clear in the hold (captions.holdClear), bars grow on the shot word, temporalis fan, wider gape; round 3: ear inset 1.5x at full framing and the brain zoom kept out of the bottom safe zone (round-2 pixel fails), the phone's reel shows this video's chart, bigger watchers, masseter over the ramus |
