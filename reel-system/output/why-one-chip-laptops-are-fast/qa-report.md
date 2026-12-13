# QA report: why-one-chip-laptops-are-fast

**Result: FAIL** (round 6; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T06:01Z

Failing:
- first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?"

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 39.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 60 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.50 s (from 2.07 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.50 s) |
| WARN | beats >= 0.25 s apart | 3.57/3.70 s; 18.30/18.50 s; 26.13/26.37 s; 28.73/28.93 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| FAIL | first line 8 words or fewer | 9 words: "Why can a 16-gig laptop beat a 32-gig one?" |
| PASS | hook payload word by 1.2 s | "16-gig" at 0.56 s |
| PASS | ends 0.2 s after the last word | video 1173 frames, last word ends 38.88 s -> expected 1173 |
| PASS | length 25-60 s | 39.10 s |
| WARN | sfx no denser than 1 per 1.5 s | 20 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 2.0 s |
| PASS | layout: mascot poses exist | 24 cue(s); poses: off, point-right, thumbs-up, point, count-1, think, count-2, point-up, count-3, hold, stop, facepalm, hands-together, shrug, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | 3 indexed item(s): 01 processor, 02 graphics card, 03 ram |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.69 LUFS, music stem -45.69 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 15 sfx: pop@1.733s, whoosh@3.567s, pop@5.567s, whoosh@9.9s, pop@12.867s, whoosh@15.167s, pop@19.6s, whoosh@21.533s, whoosh@23.6s, whoosh@26.133s, pop@28s, whoosh@29.633s, whoosh@32.5s, click@35.933s, whoosh@37.433s |
| PASS | final loudness about -14 LUFS | -14.95 LUFS integrated, true peak -2.52 dBTP |
| PASS | true peak below -1 dBTP | -2.52 dBTP |

## 4. Stills (62 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the race with '16 GB' vs '32 GB', both chip badges and the caption 'Why'; the counters start on 'can'.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 01_t0.17_shot-s1-studio.png | 0.17 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 02_t0.43_beat-s1.0-go.png | 0.43 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 05_t1.90_beat-s1.1-win.png | 1.90 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 06_t2.23_beat-s1.2-cam540930104.png | 2.23 s | PASS | PASS: studio race: the photo MacBook Pro (silver) and the drawn gaming laptop fill ~95% of the width, app-like screen UIs with the big %, chip badges (Apple mark on the Apple M5, NVIDIA mark on the RTX 5060 Laptop) on leader lines, 16 GB white / 32 GB grey; footnote credits the MacBook photo |
| 07_t3.73_shot-s2-studio.png | 3.73 s | WARN: bright pixels in the right IG column (8600) | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 08_t3.87_beat-s2.0-setinside122.png | 3.87 s | PASS | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 09_t5.03_beat-s2.1-show0.png | 5.03 s | PASS | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 10_t5.33_beat-s2.2-setshared110.png | 5.33 s | PASS | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 11_t5.73_beat-s2.3-show1.png | 5.73 s | PASS | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 12_t6.43_beat-s2.4-cam540860112.png | 6.43 s | PASS | PASS: push-in from the MacBook into the Apple package photo (memory packages beside the SoC, solder-ball row under the substrate); 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column |
| 13_t7.13_shot-s3-studio.png | 7.13 s | PASS | PASS: real PC interior photo on black, processor outlined gold with the Processor pill; footnote readable over the faded band |
| 14_t7.63_beat-s3.0-cam540900108.png | 7.63 s | PASS | PASS: real PC interior photo on black, processor outlined gold with the Processor pill; footnote readable over the faded band |
| 15_t8.47_beat-s3.1-cam52080014.png | 8.47 s | PASS | PASS: real PC interior photo on black, processor outlined gold with the Processor pill; footnote readable over the faded band |
| 16_t9.07_beat-s3.3-show0.png | 9.07 s | PASS | PASS: real PC interior photo on black, processor outlined gold with the Processor pill; footnote readable over the faded band |
| 17_t10.07_shot-s4-studio.png | 10.07 s | WARN: bright pixels in the right IG column (217) | PASS: the thinker drawn literally: chip on a classroom desk under a lamp, chalkboard behind; pill on the chip |
| 18_t10.90_shot-s5-studio.png | 10.90 s | PASS | PASS: camera on the graphics card (violet outline, Graphics card pill); on 'locker.' the steel locker opens with GDDR chips and the 8 GB spec |
| 19_t11.80_beat-s5.1-setgpu18.png | 11.80 s | PASS | PASS: camera on the graphics card (violet outline, Graphics card pill); on 'locker.' the steel locker opens with GDDR chips and the 8 GB spec |
| 20_t13.03_beat-s5.3-setvram124.png | 13.03 s | WARN: bright pixels in the right IG column (250) | PASS: camera on the graphics card (violet outline, Graphics card pill); on 'locker.' the steel locker opens with GDDR chips and the 8 GB spec |
| 21_t13.73_shot-s6-studio.png | 13.73 s | WARN: bright pixels at the left/right edge (3107): possible cut-off | PASS: pan to the RAM sticks (teal outline, RAM pill); Spool holds the RAM stick prop |
| 22_t14.37_beat-s6.1-setram18.png | 14.37 s | PASS | PASS: pan to the RAM sticks (teal outline, RAM pill); Spool holds the RAM stick prop |
| 23_t15.33_shot-s7-studio.png | 15.33 s | PASS | PASS: RAM as the main library: full-width bookshelves, teal sweep, pill |
| 24_t16.13_shot-s8-studio.png | 16.13 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 25_t16.47_beat-s8.0-settravel130.png | 16.47 s | WARN: bright pixels at the left/right edge (72): possible cut-off | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 26_t17.60_beat-s8.1-setcopy110.png | 17.60 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 27_t18.47_beat-s8.2-settravel340.png | 18.47 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 28_t18.67_beat-s8.3-setnarrow114.png | 18.67 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 29_t19.77_beat-s8.5-show1.png | 19.77 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 30_t20.50_beat-s8.7-settravel645.png | 20.50 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 31_t21.10_beat-s8.8-cam540920115.png | 21.10 s | PASS | PASS: eye-level hallway (PCIe): photocopies carried toward the violet graphics door, narrows on 'narrow', 64 GB/s spec; Spool holds papers then the stopwatch; top safe zone black after the round-6 fix |
| 32_t21.70_shot-s9-studio.png | 21.70 s | PASS | PASS: DDR5 module macro with printed SK hynix markings and gold contacts, depth-of-field bands; chips heat red with the 640 pJ spec (loss red) |
| 33_t22.17_beat-s9.0-setheat114.png | 22.17 s | PASS | PASS: DDR5 module macro with printed SK hynix markings and gold contacts, depth-of-field bands; chips heat red with the 640 pJ spec (loss red) |
| 34_t22.63_beat-s9.1-show0.png | 22.63 s | PASS | PASS: DDR5 module macro with printed SK hynix markings and gold contacts, depth-of-field bands; chips heat red with the 640 pJ spec (loss red) |
| 35_t23.10_beat-s9.2-cam400105013.png | 23.10 s | PASS | PASS: DDR5 module macro with printed SK hynix markings and gold contacts, depth-of-field bands; chips heat red with the 640 pJ spec (loss red) |
| 36_t23.77_shot-s10-studio.png | 23.77 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 37_t24.30_beat-s10.0-setmerge126.png | 24.30 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 38_t24.87_beat-s10.1-setdie118.png | 24.87 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 39_t25.23_beat-s10.3-sethiCpu16.png | 25.23 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 40_t25.53_beat-s10.5-sethiGpu16.png | 25.53 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 41_t25.80_beat-s10.7-sethiMem16.png | 25.80 s | PASS | PASS: PC parts fly onto the package and merge; the die wipes in with gold CPU / violet GPU / teal memory blocks, each lit with its pill; Spool holds the chip prop |
| 42_t26.30_shot-s11-studio.png | 26.30 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 43_t26.53_beat-s11.0-show0.png | 26.53 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 44_t27.63_beat-s11.1-hide0.png | 27.63 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 45_t28.17_beat-s11.5-show3.png | 28.17 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 46_t28.90_beat-s11.6-setgone116.png | 28.90 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 47_t29.10_beat-s11.7-cam5401080112.png | 29.10 s | PASS | PASS: one shared library table: two banker's lamps, processor and graphics readers, beams to one open book, check verdict, copies fade on 'no copies.' |
| 48_t29.80_shot-s12-studio.png | 29.80 s | PASS | PASS: the catch: same studio laptops with memory-bandwidth screens counting to 153 vs 384 GB/s, labels 'shared pool' / 'own locker'; nothing cropped |
| 49_t30.17_mascot-m20-shrug.png | 30.17 s | PASS | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 50_t30.70_beat-s12.0-cam540940106.png | 30.70 s | PASS | PASS: the catch: same studio laptops with memory-bandwidth screens counting to 153 vs 384 GB/s, labels 'shared pool' / 'own locker'; nothing cropped |
| 51_t31.63_beat-s12.1-cam56096010.png | 31.63 s | PASS | PASS: the catch: same studio laptops with memory-bandwidth screens counting to 153 vs 384 GB/s, labels 'shared pool' / 'own locker'; nothing cropped |
| 52_t32.67_shot-s13-unspool.png | 32.67 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 53_t33.33_beat-s13.0-ui1.png | 33.33 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 54_t34.03_beat-s13.1-ui2.png | 34.03 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 55_t35.00_beat-s13.2-ui3.png | 35.00 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 56_t36.10_beat-s13.3-ui4.png | 36.10 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 57_t36.67_beat-s13.4-ui4.png | 36.67 s | PASS | PASS: house CTA phone unchanged: notes -> reel -> quiz, answer picked in the hold; caption clears |
| 58_t37.60_shot-s14-studio.png | 37.60 s | PASS | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 59_t38.00_beat-s14.0-cam600930106.png | 38.00 s | WARN: bright pixels at the left/right edge (1173): possible cut-off | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 60_t38.43_beat-s14.1-cam54096010.png | 38.43 s | PASS | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 61_t39.07_last.png | 39.07 s | PASS | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key), and each product still compared side by side with its reference image in refs.md (MacBook photo, Legion / MSI gaming laptops, PC interior, Apple M1 Pro package, DDR5 module, banker's lamp, copy paper, stopwatch, die shots).



Known owner decision (not fixed): the hook line is 9 words (timing check FAIL 'first line 8 words or fewer'), kept as recorded.
Pixel-check WARNs are product art (the MacBook push-in, desk, hallway walls, laptops) reaching the IG column or frame edge during moves; no text, label or Spool is there.

Round 5 (first studio render) found: the hallway's ceiling light behind 'tops.' in the top safe zone (pixel FAIL at 21.10 s) and the last frame cropping the 16 GB laptop and its label. Fixed in round 6: the studio scene keeps y < 250 black, and the loop shot pulls back to the frame-0 framing.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | - |
| 2 | FAIL (visual review by hand) | faster.: 153/384 GB/s specs overlap the RAM top and the board is cropped at the left edge under the catch camera | camera pulls back to 1.15x on '64' so the specs clear the board; phone 1.2x; new beats (cam push on 'processor,', CPU glow on 'thinker.', GPU glow on 'card,', RAM glow on 'RAM,', push on 'library.', dolly on 'tops.'); 4 sfx dropped |
| 3 | PASS | - | catch camera changed to 585,985 at 1.15x so both specs sit clear of the board and nothing is cropped |
| 4 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | new contest hook: two laptops race (16 GB one-chip wins, illustration from research.md 6), new hook line 'Why can a 16-gig laptop beat a 32-gig one?' (one new take for that line; old first sentence cut between sentences), Spool off in the hook, race at 0% as the loop shot, 8 GB spec moved to the locker line |
| 5 | FAIL | first line 8 words or fewer: 9 words (owner decision); pixel check FAIL 31_t21.10: hallway ceiling light in the top safe zone; last frame crops the 16 GB laptop and label | studio rebuild (owner 2026-12-13): photoreal laptops, PC photo, package, die, DDR5 macro, school metaphor worlds, 14 shots, a reference for every element |
| 6 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | studio scene keeps the top safe zone black; loop shot pulls back to the frame-0 framing; footnote band fades to black |
