# QA report: why-one-chip-laptops-are-fast

**Result: FAIL** (round 8; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T07:07Z

Failing:
- first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?"

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 39.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 65 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.50 s (from 2.07 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.50 s) |
| WARN | beats >= 0.25 s apart | 3.57/3.70 s; 7.37/7.47 s; 18.30/18.50 s; 26.13/26.37 s; 28.73/28.93 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| FAIL | first line 8 words or fewer | 9 words: "Why can a 16-gig laptop beat a 32-gig one?" |
| PASS | hook payload word by 1.2 s | "16-gig" at 0.56 s |
| PASS | ends 0.2 s after the last word | video 1173 frames, last word ends 38.88 s -> expected 1173 |
| PASS | length 25-60 s | 39.10 s |
| WARN | sfx no denser than 1 per 1.5 s | 19 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 2.1 s |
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
| PASS | music 18-22 dB under voice | voice -25.69 LUFS, music stem -45.64 LUFS -> 19.9 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 14 sfx: pop@1.733s, whoosh@3.567s, pop@5.567s, whoosh@9.9s, pop@12.867s, whoosh@15.167s, pop@19.6s, whoosh@21.533s, whoosh@23.6s, whoosh@26.133s, pop@28s, whoosh@29.633s, whoosh@32.5s, whoosh@37.433s |
| WARN | final loudness about -14 LUFS | -15.67 LUFS integrated, true peak -1.79 dBTP |
| PASS | true peak below -1 dBTP | -1.79 dBTP |

## 4. Stills (63 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the race with '16 GB' vs '32 GB', both chip tiles and the caption 'Why'; the counters start on 'can'.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels in the right IG column (208) | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 01_t0.17_shot-s1-studio.png | 0.17 s | PASS | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 02_t0.43_beat-s1.0-go.png | 0.43 s | WARN: bright pixels in the right IG column (214) | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 03_t0.50_0.5s.png | 0.50 s | WARN: bright pixels in the right IG column (216) | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 04_t1.00_1.0s.png | 1.00 s | WARN: bright pixels in the right IG column (223) | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 05_t1.90_beat-s1.1-win.png | 1.90 s | WARN: bright pixels in the right IG column (236) | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 06_t2.23_beat-s1.2-cam540930104.png | 2.23 s | WARN: bright pixels at the left/right edge (377): possible cut-off | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 07_t3.73_shot-s2-studio.png | 3.73 s | WARN: bright pixels in the right IG column (7820) | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 08_t3.87_beat-s2.0-setinside122.png | 3.87 s | PASS | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 09_t5.03_beat-s2.1-show0.png | 5.03 s | PASS | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 10_t5.33_beat-s2.2-setshared110.png | 5.33 s | WARN: bright pixels at the left/right edge (80): possible cut-off | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 11_t5.73_beat-s2.3-show1.png | 5.73 s | PASS | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 12_t6.43_beat-s2.4-cam540860112.png | 6.43 s | PASS | PASS: push-in from the drawn Mac into the drawn M5 package: polished lid with etched Apple mark, two LPDDR5X packages with etched text beside it, solder-ball row, light sweep; 'One chip + its memory' pill and 16 GB spec clear of captions and the IG column; matches the Apple package ref |
| 13_t7.13_shot-s3-studio.png | 7.13 s | PASS | PASS: drawn gaming-laptop mainboard (no desktop, no GIGABYTE/GEFORCE): two blower fans spinning, copper heat-pipe cooler lifts off to reveal CPU, GPU with GDDR7, SO-DIMM, M.2 SSD and the battery; processor outlined gold with the pill; matches the laptop heatsink / fan / ThinkPad cooling refs |
| 14_t7.53_beat-s3.0-setlift128.png | 7.53 s | PASS | PASS: drawn gaming-laptop mainboard (no desktop, no GIGABYTE/GEFORCE): two blower fans spinning, copper heat-pipe cooler lifts off to reveal CPU, GPU with GDDR7, SO-DIMM, M.2 SSD and the battery; processor outlined gold with the pill; matches the laptop heatsink / fan / ThinkPad cooling refs |
| 15_t7.63_beat-s3.1-cam520880108.png | 7.63 s | WARN: bright pixels in the right IG column (274) | PASS: drawn gaming-laptop mainboard (no desktop, no GIGABYTE/GEFORCE): two blower fans spinning, copper heat-pipe cooler lifts off to reveal CPU, GPU with GDDR7, SO-DIMM, M.2 SSD and the battery; processor outlined gold with the pill; matches the laptop heatsink / fan / ThinkPad cooling refs |
| 16_t8.47_beat-s3.2-cam430740155.png | 8.47 s | PASS | PASS: drawn gaming-laptop mainboard (no desktop, no GIGABYTE/GEFORCE): two blower fans spinning, copper heat-pipe cooler lifts off to reveal CPU, GPU with GDDR7, SO-DIMM, M.2 SSD and the battery; processor outlined gold with the pill; matches the laptop heatsink / fan / ThinkPad cooling refs |
| 17_t9.07_beat-s3.4-show0.png | 9.07 s | PASS | PASS: drawn gaming-laptop mainboard (no desktop, no GIGABYTE/GEFORCE): two blower fans spinning, copper heat-pipe cooler lifts off to reveal CPU, GPU with GDDR7, SO-DIMM, M.2 SSD and the battery; processor outlined gold with the pill; matches the laptop heatsink / fan / ThinkPad cooling refs |
| 18_t10.07_shot-s4-studio.png | 10.07 s | WARN: bright pixels in the right IG column (213) | PASS: the thinker drawn literally: chip on a classroom desk under a lamp, chalkboard behind; pill on the chip |
| 19_t10.90_shot-s5-studio.png | 10.90 s | WARN: bright pixels in the right IG column (288) | PASS: camera on the laptop graphics chip with its GDDR7 (violet outline, Graphics card pill); on 'locker.' the steel locker opens beside it with the 8 GB spec |
| 20_t11.80_beat-s5.1-setgpu18.png | 11.80 s | PASS | PASS: camera on the laptop graphics chip with its GDDR7 (violet outline, Graphics card pill); on 'locker.' the steel locker opens beside it with the 8 GB spec |
| 21_t13.03_beat-s5.3-setvram124.png | 13.03 s | PASS | PASS: camera on the laptop graphics chip with its GDDR7 (violet outline, Graphics card pill); on 'locker.' the steel locker opens beside it with the 8 GB spec |
| 22_t13.73_shot-s6-studio.png | 13.73 s | PASS | PASS: pan to the drawn SO-DIMM (teal outline, RAM pill); Spool holds the RAM stick prop |
| 23_t14.37_beat-s6.1-setram18.png | 14.37 s | PASS | PASS: pan to the drawn SO-DIMM (teal outline, RAM pill); Spool holds the RAM stick prop |
| 24_t15.33_shot-s7-studio.png | 15.33 s | PASS | PASS: RAM as the main library: full-width bookshelves, teal sweep, pill |
| 25_t16.13_shot-s8-studio.png | 16.13 s | PASS | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 26_t16.47_beat-s8.0-settravel130.png | 16.47 s | WARN: bright pixels at the left/right edge (104): possible cut-off | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 27_t17.60_beat-s8.1-setcopy110.png | 17.60 s | PASS | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 28_t18.47_beat-s8.2-settravel340.png | 18.47 s | WARN: bright pixels at the left/right edge (76): possible cut-off | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 29_t18.67_beat-s8.3-setnarrow114.png | 18.67 s | PASS | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 30_t19.77_beat-s8.5-show1.png | 19.77 s | PASS | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 31_t20.50_beat-s8.7-settravel645.png | 20.50 s | WARN: bright pixels at the left/right edge (216): possible cut-off | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 32_t21.10_beat-s8.8-cam540920115.png | 21.10 s | PASS | PASS: the hallway (PCIe): locker-lined corridor, papers travelling down it, 64 GB/s spec; nothing in the top safe zone |
| 33_t21.70_shot-s9-studio.png | 21.70 s | WARN: bright pixels at the left/right edge (263): possible cut-off; bright pixels in the right IG column (216) | PASS: macro of the drawn DDR5 SO-DIMM: etched chip text, PMIC, label, gold fingers, depth-of-field blur, heat glow on 'energy', 640 pJ spec |
| 34_t22.17_beat-s9.0-setheat114.png | 22.17 s | PASS | PASS: macro of the drawn DDR5 SO-DIMM: etched chip text, PMIC, label, gold fingers, depth-of-field blur, heat glow on 'energy', 640 pJ spec |
| 35_t22.63_beat-s9.1-show0.png | 22.63 s | PASS | PASS: macro of the drawn DDR5 SO-DIMM: etched chip text, PMIC, label, gold fingers, depth-of-field blur, heat glow on 'energy', 640 pJ spec |
| 36_t23.10_beat-s9.2-cam400105013.png | 23.10 s | WARN: bright pixels at the left/right edge (80): possible cut-off; bright pixels in the right IG column (2328) | PASS: macro of the drawn DDR5 SO-DIMM: etched chip text, PMIC, label, gold fingers, depth-of-field blur, heat glow on 'energy', 640 pJ spec |
| 37_t23.77_shot-s10-studio.png | 23.77 s | WARN: bright pixels at the left/right edge (776): possible cut-off | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 38_t24.30_beat-s10.0-setmerge126.png | 24.30 s | PASS | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 39_t24.87_beat-s10.1-setdie118.png | 24.87 s | PASS | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 40_t25.23_beat-s10.3-sethiCpu16.png | 25.23 s | PASS | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 41_t25.53_beat-s10.5-sethiGpu16.png | 25.53 s | PASS | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 42_t25.80_beat-s10.7-sethiMem16.png | 25.80 s | PASS | PASS: the three board thumbnails (drawn crops of the laptop board) fly in and merge into the drawn M5 die: gold CPU cores, violet GPU cores, teal memory alongside; labels clear |
| 43_t26.30_shot-s11-studio.png | 26.30 s | PASS | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 44_t26.53_beat-s11.0-show0.png | 26.53 s | WARN: bright pixels at the left/right edge (74): possible cut-off | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 45_t27.63_beat-s11.1-hide0.png | 27.63 s | PASS | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 46_t28.17_beat-s11.5-show3.png | 28.17 s | PASS | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 47_t28.90_beat-s11.6-setgone116.png | 28.90 s | PASS | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 48_t29.10_beat-s11.7-cam5401080112.png | 29.10 s | PASS | PASS: shared library table: processor and graphics lamps reading one book, no copies; tick on 'no copies' |
| 49_t29.80_shot-s12-studio.png | 29.80 s | PASS | PASS: the catch: back to the two drawn laptops, bandwidth screens (153 vs 384 GB/s), 'shared pool' / 'own locker'; NVIDIA tile unchanged and fitted |
| 50_t30.17_mascot-m20-shrug.png | 30.17 s | PASS | PASS: the catch: back to the two drawn laptops, bandwidth screens (153 vs 384 GB/s), 'shared pool' / 'own locker'; NVIDIA tile unchanged and fitted |
| 51_t30.70_beat-s12.0-cam540940106.png | 30.70 s | WARN: bright pixels at the left/right edge (258): possible cut-off; bright pixels in the right IG column (268) | PASS: the catch: back to the two drawn laptops, bandwidth screens (153 vs 384 GB/s), 'shared pool' / 'own locker'; NVIDIA tile unchanged and fitted |
| 52_t31.63_beat-s12.1-cam56096010.png | 31.63 s | WARN: bright pixels at the left/right edge (439): possible cut-off | PASS: the catch: back to the two drawn laptops, bandwidth screens (153 vs 384 GB/s), 'shared pool' / 'own locker'; NVIDIA tile unchanged and fitted |
| 53_t32.67_shot-s13-unspool.png | 32.67 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 54_t33.33_beat-s13.0-ui1.png | 33.33 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 55_t34.03_beat-s13.1-ui2.png | 34.03 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 56_t35.00_beat-s13.2-ui3.png | 35.00 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 57_t36.10_beat-s13.3-ui4.png | 36.10 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 58_t36.67_beat-s13.4-ui4.png | 36.67 s | PASS | PASS: house CTA phone: 'unspool.cc' in lime in the header the whole shot, notes -> reel -> quiz (card opaque, no REEL ghost), answer picked in the hold; Spool fully in frame; caption clears |
| 59_t37.60_shot-s14-studio.png | 37.60 s | WARN: bright pixels in the right IG column (232) | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 60_t38.00_beat-s14.0-cam600930106.png | 38.00 s | WARN: bright pixels at the left/right edge (1910): possible cut-off; bright pixels in the right IG column (158) | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 61_t38.43_beat-s14.1-cam54096010.png | 38.43 s | WARN: bright pixels at the left/right edge (94): possible cut-off; bright pixels in the right IG column (205) | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |
| 62_t39.07_last.png | 39.07 s | WARN: bright pixels in the right IG column (232) | PASS: back to the race at 0% framed like frame 0, so the loop meets the first frame |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key), and each product still compared side by side with its reference image in refs.md (MacBook Pro and Legion/MSI gaming-laptop photos, laptop heatsink, centrifugal fan and ThinkPad cooling photos, Apple M1 Pro package, DDR5 module, GDDR6 board, die shots, banker's lamp, stopwatch). No photo appears in any frame: every product is drawn and animated in code; photos are references only.



Known owner decision (not fixed): the hook line is 9 words (timing check FAIL 'first line 8 words or fewer'), kept as recorded.
Pixel-check WARNs are drawn product art (laptops, board, hallway walls, SO-DIMM) reaching the IG column or frame edge during camera moves; no text, label or Spool is there.

Round 8 (owner 2026-12-13: "the voice gets cutoff from the beep at this frame also it should say unspool.cc on the phone"): the held pause after 'quizzes.' had left a sliver of 'So,' before the inserted silence (a clipped syllable) followed by the answer-tap click; the mixer now mutes that sliver and fades in after inserted silences (voice.mp3 untouched), the CTA click is gone, effects sit >= 10 dB under audible words, and the limiter looks ahead 20 ms / releases 400 ms so it no longer chops syllables (voice-vs-mix gain swing p95 3.5 -> 1.5 dB). Phone shows unspool.cc in lime in its header; the quiz card is opaque from its first frame (no 'REEL · 0:38' ghost); Spool bottom 36 so the feet stay in frame.
Round 7 (owner 2026-12-13: "extremely realistic animated not photos and the Nvidia logo should fit in the element"): all four photos removed from the render and assets (laptops, laptop mainboard, M5 package and SO-DIMM macro are drawn SVG with brushed metal, light sweeps, contact shadows, reflections, depth of field, spinning fans, lifting cooler, camera drift); the NVIDIA tile now carries the full NVIDIA mark (green eye + wordmark, Commons SVG) sized to the tile like the Apple mark; 'Inside the PC' is a gaming-laptop interior with no GIGABYTE/GEFORCE branding; the gaming laptop is a bright Eclipse grey; Spool back to 340 px with the footnote moved to x 500.
Round 5 (first studio render) found: the hallway's ceiling light behind 'tops.' in the top safe zone and the last frame cropping the 16 GB laptop. Fixed in round 6.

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
