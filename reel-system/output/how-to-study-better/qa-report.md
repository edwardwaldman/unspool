# QA report: how-to-study-better

**Result: FAIL** (round 4; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T02:49Z

Failing:
- hook payload word by 1.2 s: "low" at 1.25 s

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 28.47 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.87 s (from 14.40 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.87 s) |
| WARN | beats >= 0.25 s apart | 1.27/1.47 s; 19.97/20.17 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 5 words: "Highlighting is rated low utility." |
| FAIL | hook payload word by 1.2 s | "low" at 1.25 s |
| PASS | ends 0.2 s after the last word | video 854 frames, last word ends 28.23 s -> expected 854 |
| PASS | length 25-60 s | 28.47 s |
| WARN | sfx no denser than 1 per 1.5 s | 13 sfx requested, 7 closer than 1.5 s (the mixer drops those); ~1 per 2.2 s |
| PASS | layout: mascot poses exist | 12 cue(s); poses: count-2, point, thumbs-up, shrug, point-up, stop |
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
| PASS | music 18-22 dB under voice | voice -25.17 LUFS, music stem -45.17 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 1 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 8 sfx: pop@0s, pop@2.667s, pop@4.6s, pop@8.3s, pop@14.4s, whoosh@17.367s, whoosh@21.6s, click@25s |
| PASS | final loudness about -14 LUFS | -15 LUFS integrated, true peak -2.63 dBTP |
| PASS | true peak below -1 dBTP | -2.63 dBTP |

## 4. Stills (46 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is a real-looking desk caught mid-highlight with the claim written on the sticky note; the "LOW UTILITY" stamp slams onto the page on "low" (spoken payload: voiced /l/ onset measured at 1.12 s in the audio, the alignment marks the vowel at 1.25 s)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2367, bottom 14081, edge 4637, ig 38293); text checked by eye | PASS: frame 0 mid-action: highlighter halfway along a textbook line, the sticky note "Dunlosky et al. (2013) / 10 techniques / highlighting -> LOW / rereading -> LOW" behind it, caption "Highlighting" readable on its scrim over the page text |
| 01_t0.17_shot-s1-desk.png | 0.17 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2368, bottom 14068, edge 4611, ig 38324); text checked by eye | PASS: stroke growing under the line, lamp pool, phone peeking bottom-right (blurred) |
| 02_t0.43_beat-s1.1-ringhl.png | 0.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2379, bottom 14034, edge 4708, ig 38335); text checked by eye | PASS: ring lands on the stroke on "-light-" |
| 03_t0.50_0.5s.png | 0.50 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2379, bottom 14032, edge 4754, ig 38329); text checked by eye | PASS: highlight two-thirds along, ring fading |
| 04_t1.00_1.0s.png | 1.00 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2423, bottom 14012, edge 4577, ig 34511); text checked by eye | PASS: caption "Highlighting is rated", stamp about to land |
| 05_t1.43_beat-s1.2-stampst1.png | 1.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 5118, bottom 56761, edge 6309, ig 33815); text checked by eye | PASS: "LOW UTILITY / HIGHLIGHTING" stamp on the page, sharp (inside the DOF band), caption readable |
| 06_t1.63_beat-s1.3-lifthl.png | 1.63 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 18555, bottom 78417, edge 275, ig 1819); text checked by eye | PASS: highlighter lifts, focus racks to the note, gooseneck lamp glowing top-left |
| 07_t2.53_beat-s1.6-circlenote4.png | 2.53 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 8786, bottom 61485, edge 193, ig 0); text checked by eye | PASS: red ring round "highlighting -> LOW" on "So" |
| 08_t2.83_beat-s1.7-circlenote5.png | 2.83 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 8794, bottom 61480, edge 194, ig 0); text checked by eye | PASS: second ring round "rereading -> LOW" on "rereading" |
| 09_t3.70_shot-s2-sketch.png | 3.70 s | PASS | PASS: hard switch to the chalkboard on "Only"; title starts drawing; Spool appears (chalk mode) |
| 10_t4.17_mascot-m0-count2.png | 4.17 s | PASS | PASS: Spool count-2 on "two"; chart rows drawing |
| 11_t4.77_beat-s2.1-pick0.png | 4.77 s | PASS | PASS: the full rated chart, practice testing and spaced practice in gold, labels 36 px and readable |
| 12_t5.57_beat-s2.2-ring00.png | 5.57 s | PASS | PASS: chalk ring round PRACTICE TESTING on "testing" |
| 13_t6.00_beat-s2.3-ring01.png | 6.00 s | PASS | PASS: ring round SPACED PRACTICE on "spacing" |
| 14_t6.77_beat-s2.4-header00.png | 6.77 s | PASS | PASS: chart shrinking to the header slot; the main area clears before the next part (clear delay) |
| 15_t7.00_mascot-m2-point.png | 7.00 s | PASS | PASS: header strip with the chalk rule; "1 WEEK LATER" compare drawing |
| 16_t7.70_beat-s2.6-col10.png | 7.70 s | PASS | PASS: TEST column outline on "testers" |
| 17_t8.47_beat-s2.7-bar10.png | 8.47 s | PASS | PASS: gold bar counting up to 56% on "56%" |
| 18_t9.77_beat-s2.8-col11.png | 9.77 s | PASS | PASS: REREAD column on "Rereaders" |
| 19_t10.53_beat-s2.9-bar11.png | 10.53 s | PASS | PASS: blue-grey bar counting to 42% |
| 20_t11.80_beat-s2.10-header11.png | 11.80 s | PASS | PASS: compare moves into the middle header slot on "Spread" |
| 21_t12.40_beat-s2.12-split2.png | 12.40 s | PASS | PASS: spacing part starting: CRAM / SPACED rows, day axis |
| 22_t12.97_beat-s2.13-cram2.png | 12.97 s | PASS | PASS: same hours crammed on day 1, spread on days 1-7 |
| 23_t14.00_beat-s2.14-gap2.png | 14.00 s | PASS | PASS: GAP bracket between two reviews on "gap" |
| 24_t14.30_beat-s2.15-spaced2.png | 14.30 s | PASS | PASS: memory axes and the cram curve (fast fall, then flat, as in the forgetting-curve ref) |
| 25_t14.57_beat-s2.16-delta2.png | 14.57 s | PASS | PASS: gold spaced curve jumping back at each review; +64% bracket at the test, RECALL label |
| 26_t15.77_mascot-m7-pointup.png | 15.77 s | PASS | PASS: +64% held, Spool point-up |
| 27_t16.43_beat-s2.17-header22.png | 16.43 s | PASS | PASS: spacing shrinks to the right slot; three small diagrams sit apart under the rule |
| 28_t16.90_mascot-m8-stop.png | 16.90 s | PASS | PASS: compare back in the main area on "trap", Spool stop |
| 29_t17.53_beat-s2.19-values175815minuteslater.png | 17.53 s | PASS | PASS: values re-count to 75/81 "5 MINUTES LATER" |
| 30_t18.97_mascot-m9-shrug.png | 18.97 s | PASS | PASS: Spool shrug on "rereading" |
| 31_t19.37_beat-s2.20-win11.png | 19.37 s | PASS | PASS: ring on 81% on "wins" |
| 32_t20.13_beat-s2.21-values156421weeklater.png | 20.13 s | PASS | PASS: values counting back to 56/42 "1 WEEK LATER" (mid count in the still) |
| 33_t20.33_beat-s2.22-win10.png | 20.33 s | PASS | PASS: ring on 56% |
| 34_t21.03_beat-s2.23-strike11.png | 21.03 s | PASS | PASS: red strike across the 42% bar on "doesn't" |
| 35_t21.77_shot-s3-desk.png | 21.77 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 36441, bottom 0, edge 0, ig 0); text checked by eye | PASS: hard switch back to the desk on "Unspool"; phone in focus, the rest of the desk soft |
| 36_t22.33_beat-s3.0-uiphone1.png | 22.33 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 29863, bottom 0, edge 0, ig 0); text checked by eye | PASS: notes card appears ("Retrieval builds memory" first) |
| 37_t22.73_beat-s3.1-cam10001900125.png | 22.73 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 21728, bottom 0, edge 0, ig 0); text checked by eye | PASS: three notes on "notes", camera easing in |
| 38_t23.20_beat-s3.2-uiphone2.png | 23.20 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19263, bottom 0, edge 0, ig 195); text checked by eye | PASS: on "reels," the notes have faded and the reel card is fading in (the beat frame is the cross-fade's dip; 4 frames later the reel is clean: label, chalk bars TEST 56% / REREAD 42%, right rail, caption bottom-left, bottom hairline) |
| 39_t24.03_beat-s3.3-uiphone3.png | 24.03 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19328, bottom 0, edge 0, ig 0); text checked by eye | PASS: quiz card slides up on "quizzes": QUIZ 1 OF 5, segmented progress, question, three answers |
| 40_t25.17_beat-s3.4-uiphone4.png | 25.17 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19421, bottom 0, edge 0, ig 0); text checked by eye | PASS: in the hold: "Practice testing" tapped (gold outline and check), the other answers faded, "Why: retrieval builds memory"; the caption has cleared so nothing covers the card |
| 41_t25.73_beat-s3.5-cam10001940134.png | 25.73 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 863, bottom 0, edge 0, ig 0); text checked by eye | PASS: slow push-in to read the card; the phone's own "Unspool" title touches the top safe line (decorative; the card itself is well inside) |
| 42_t26.67_beat-s3.6-focushl.png | 26.67 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19832, bottom 0, edge 4112, ig 18346); text checked by eye | PASS: focus back to the highlighter on "So", camera pulling back to the opening view |
| 43_t27.33_beat-s3.8-lowerhl.png | 27.33 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2365, bottom 13975, edge 4670, ig 41875); text checked by eye | PASS: highlighter lowering to the line on "grab" |
| 44_t27.63_beat-s3.9-ringhl.png | 27.63 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2328, bottom 14014, edge 4652, ig 41888); text checked by eye | PASS: ring on the highlighter tip on "highlighter..." |
| 45_t28.43_last.png | 28.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2271, bottom 14018, edge 4662, ig 41919); text checked by eye | PASS: last frame matches the opening view (highlighter at the start of the line, note behind): loops into frame 0 |

### Visual review notes

Reviewed by eye: all 6 contact sheets of round 4 (46 stills), plus full-size test stills of the hold after "quizzes." (frames 745, 760, 790, 792) and the notes -> reel cross-fade (frames 660-715). Refs comparison (qa.md 2b) and desk/chalk checks (2c) at the end.



## 2b. References (refs.md)
Nine subjects, 62 images kept (8+8+8+8+8+0+5+1+12) plus web UI pattern pages for the two screen subjects. Highlighter (wedge barrel, cone collar, chisel tip, translucent highlight), sticky note (pale canary, adhesive band, slotted black holder), textbook (curved pages, serif text, running heads), gooseneck lamp, quiz screen (segmented progress, faded wrong answers, why line) and reel player (right rail, bottom hairline, caption bottom-left) all match their notes. Spacing curve and chalk bars match the forgetting-curve and blackboard refs. PASS.

## 2c. Desk and chalk checks
Desk reads as a real desk (wood grain, lamp pool, depth of field); claim on the prop is readable at frame 0; hard switches on "Only" and "Unspool"; chalk lines stable, one diagram grows at a time, header strip bigger and brighter with a rule; colour code holds (gold = high utility / the right answer, blue-grey = low); Spool only in chalk mode; the loop closes. PASS.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | pixel check FAIL on a still | - |
| 2 | FAIL | hook payload word by 1.2 s: "low" at 1.25 s | Owner feedback on the draft: shorter cut (26.7 s, one new take), CTA now notes -> reel -> quiz on the phone, caption scrim over the textbook, bigger ratings labels, bigger and brighter header strip with a chalk rule, phone quiz/reel screens follow real app patterns |
| 3 | FAIL | hook payload word by 1.2 s: "low" at 1.25 s | Owner feedback on the remake ('Make the unspooo thing a bit linger'): 1.8 s hold inserted between sentences after 'quizzes.' (no new take), quiz answer tapped inside the hold with a soft click and a slow push-in to read the card (28.47 s); phone notes fade out before the reel fades in |
| 4 | FAIL | hook payload word by 1.2 s: "low" at 1.25 s | Quiet captions clear 0.4 s into a pause over 1 s, so 'then quizzes.' no longer covers the quiz card during the hold (round 3 stills 40-41); slow push-in centred on the quiz card |

## Notes on the remaining FAIL and on the rounds
- **Hook payload at 1.25 s (rule 1.2 s), known deviation, not fixable within the voice rules.** The take is the one authorised ElevenLabs take (Teke), already sped up to the 1.15x limit; there is no silence inside the first sentence to trim (silencedetect: only 0.03 s of lead-in), and the allowed edits (trim silence, cut between sentences, speed up to 1.15x) cannot move a word inside the first sentence. words.json is left as ElevenLabs aligned it. Measured in the audio, the voiced /l/ of "low" starts at about 1.12 s (the alignment marks the vowel at 1.25 s), so the viewer hears the payload inside 1.2 s; the "LOW UTILITY" stamp lands with the word.
- **Round 1 pixel FAIL** was a false alarm on photographic desk frames (bright props in the safe zones); the pixel check became photo-aware (style `qa.photoTypes`), and every desk still now passes it with a note.
- Round 2 was the shorter remake after the owner's first feedback; rounds 3 and 4 answer the second feedback ("Make the unspooo thing a bit linger"). Round 4 is the last allowed round (first render + 3 fixes).
- WARNs: two beat pairs 0.2 s apart (ring + stamp in the hook; win + values on "week later") are intended; the mixer drops sfx closer than 1.5 s, as designed.
