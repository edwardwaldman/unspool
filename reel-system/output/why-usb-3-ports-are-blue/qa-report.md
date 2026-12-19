# QA report: why-usb-3-ports-are-blue

**Result: PASS** (round 4; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-14T01:02Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 47.33 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 47 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.37 s (from 12.67 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.37 s) |
| PASS | visual change before 0.5 s | at 0.30 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 6 words: "Why are some USB ports blue?" |
| PASS | hook payload word by 1.2 s | "USB" at 0.69 s |
| PASS | ends 0.2 s after the last word | video 1420 frames, last word ends 47.11 s -> expected 1420 |
| PASS | length 25-60 s | 47.33 s |
| WARN | sfx no denser than 1 per 1.5 s | 16 sfx requested, 4 closer than 1.5 s (the mixer drops those); ~1 per 3.0 s |
| PASS | layout: mascot poses exist | 36 cue(s); poses: off, think, point, open-palm, point-up, shrug, thumbs-up, stop, wave |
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
| PASS | music 18-22 dB under voice | voice -24.13 LUFS, music stem -44.13 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 3 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 12 sfx: pop@1.6s, whoosh@4.367s, pop@5.9s, pop@12.667s, whoosh@14.767s, pop@16.667s, whoosh@22.8s, pop@25.7s, whoosh@29.167s, whoosh@32.233s, whoosh@37.333s, pop@40.233s |
| PASS | final loudness about -14 LUFS | -15.33 LUFS integrated, true peak -2 dBTP |
| PASS | true peak below -1 dBTP | -2 dBTP |

## 4. Stills (61 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **not stated**

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels at the left/right edge (1322): possible cut-off | PASS: frame 0 is a payload frame: the 3D laptop side panel at desk level (USB 2.0, the blue USB 3.0, USB-C, jack, vents), the plug and cable on the walnut desk, keys behind; 'Why'. |
| 01_t0.17_shot-s1-studio.png | 0.17 s | WARN: bright pixels at the left/right edge (645): possible cut-off | PASS: the camera eases in; the generic hand brings the blue plug toward the blue port at the right. |
| 02_t0.47_beat-s1.0-push.png | 0.47 s | PASS | PASS: push: the hand and plug approach; DOF softens the far desk. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: continuous motion, nothing clipped. |
| 04_t0.87_beat-s1.1-land.png | 0.87 s | PASS | PASS: 'USB' lands; Spool in; the plug's steel shell and windows read in perspective. |
| 05_t1.00_1.0s.png | 1.00 s | PASS | PASS: drift and orbit; contact shadows under the plugs. |
| 06_t1.77_beat-s1.2-glow.png | 1.77 s | WARN: bright pixels at the left/right edge (82): possible cut-off; bright pixels in the right IG column (352) | PASS: 'blue?' blue key box; the blue insert glows in the port. |
| 07_t2.50_shot-s2-studio.png | 2.50 s | PASS | PASS: full-height dive face-on into the blue port: the steel shell lip, the blue tongue with five SuperSpeed blades as real geometry, the springs deeper; Spool hidden (macro beat). |
| 08_t3.17_beat-s2.1-pins.png | 3.17 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 685, ig 0); text checked by eye | PASS: 'five': blades light; SUPERSPEED ROW callout top right under the caption band. |
| 09_t3.87_beat-s2.2-land.png | 3.87 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 89, ig 0); text checked by eye | PASS: callout three lines; the panel below the mouth fills the lower frame (plain but clean). |
| 10_t4.53_shot-s3-studio.png | 4.53 s | PASS | PASS: x-ray: the case is glass; the receptacle's glass shell over the tongue on the green board, legs through the board; 'X-ray view' tag. |
| 11_t5.53_beat-s3.1-port.png | 5.53 s | PASS | PASS: same framing drifting; vias and traces under the mask. |
| 12_t6.07_beat-s3.2-springs.png | 6.07 s | PASS | PASS: 'four:' the four springs light cream. |
| 13_t6.83_beat-s3.3-vbus.png | 6.83 s | PASS | PASS: 'power,' VBUS spring and its trace red; USB 2.0 ROW callout; VBUS tag; red box. |
| 14_t7.47_beat-s3.4-gnd.png | 7.47 s | PASS | PASS: 'ground,' GND tag; GND spring white. |
| 15_t8.30_beat-s3.5-data.png | 8.30 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 408, ig 219); text checked by eye | PASS: 'data' D-/D+ springs cyan; D- / D+ tags. |
| 16_t9.17_shot-s4-studio.png | 9.17 s | PASS | PASS: pull back to U7 (etched marking), Y1, D5, C21/C22, TP1/TP2, J1, USB3.0 silkscreen; Spool back. |
| 17_t9.93_beat-s4.1-turns.png | 9.93 s | PASS | PASS: 'turns,' cyan packets on the D pair; D+ / D- PAIR callout. |
| 18_t10.90_beat-s4.2-land.png | 10.90 s | PASS | PASS: packets reverse; callout readable. |
| 19_t11.93_shot-s5-studio.png | 11.93 s | PASS | PASS: 'Top' push toward U7; 'Data shown as dots' tag. |
| 20_t12.83_beat-s5.0-count.png | 12.83 s | PASS | PASS: '480' gold box; readout counting (268) over the board, clear of parts' labels. |
| 21_t14.20_beat-s5.1-land.png | 14.20 s | PASS | PASS: 480 Mb/s with bar. |
| 22_t14.93_shot-s6-studio.png | 14.93 s | PASS | PASS: full height, down onto the receptacle; motion blur on the move is smooth (14 sub-frames). |
| 23_t15.70_beat-s6.1-adds.png | 15.70 s | PASS | PASS: '3.0' gold; blades under the glass shell. |
| 24_t16.83_beat-s6.2-row.png | 16.83 s | PASS | PASS: 'second' row lit; pin tags SSTX+ 9 ... inside the frame. |
| 25_t17.60_beat-s6.3-land.png | 17.60 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 0, ig 209); text checked by eye | PASS: 'opening.' pull back; pin tags kept above y 1500 and inside the edges. |
| 26_t18.23_shot-s7-studio.png | 18.23 s | PASS | PASS: board and U7 again. |
| 27_t18.60_beat-s7.1-pairs.png | 18.60 s | PASS | PASS: SUPERSPEED PAIRS callout. |
| 28_t19.90_beat-s7.2-tx.png | 19.90 s | PASS | PASS: 'sends,' TX traces orange with serpentines; orange box. |
| 29_t21.20_beat-s7.3-rx.png | 21.20 s | WARN: bright pixels in the right IG column (175) | PASS: 'receives,' RX violet; violet box. |
| 30_t22.00_beat-s7.4-both.png | 22.00 s | WARN: bright pixels at the left/right edge (89): possible cut-off; bright pixels in the right IG column (356) | PASS: 'both' both pairs lit. |
| 31_t22.97_shot-s8-studio.png | 22.97 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 0, ig 4777); text checked by eye | PASS: full height onto the blades in pair colours. |
| 32_t23.43_beat-s8.0-pin7.png | 23.43 s | PASS | PASS: 'pin' GND_DRAIN tag; the whip to the cable has begun (intended motion blur). |
| 33_t24.27_beat-s8.1-cable.png | 24.27 s | PASS | PASS: 'drain' the cut cable end in 3D: jacket, braid wires, foil, the two foil-wrapped pairs with drain wires, power, ground and the UTP pair; DRAIN WIRE callout. |
| 34_t25.03_beat-s8.2-foil.png | 25.03 s | PASS | PASS: 'shields' foils glow; callout three lines. |
| 35_t25.87_shot-s9-studio.png | 25.87 s | PASS | PASS: 'That's' the cut end mid-frame with the cable running off; the USB 2.0 readout starts under it. |
| 36_t26.57_beat-s9.1-gb.png | 26.57 s | PASS | PASS: '5' gold box; 480 Mb/s vs 4.3 Gb/s counting, beside the section; 'Cut cable · spec colours'. |
| 37_t27.17_beat-s9.2-second.png | 27.17 s | PASS | PASS: 5 Gb/s landed with its bar and '10.4x the signalling rate'. |
| 38_t28.10_beat-s9.3-ten.png | 28.10 s | WARN: bright pixels at the left/right edge (99): possible cut-off | PASS: 'ten' both SDP pairs glow in the section. |
| 39_t29.33_shot-s10-studio.png | 29.33 s | PASS | PASS: full height: the real cutaway, a sectioned receptacle in the panel with an old USB 2.0 plug sliding in. |
| 40_t30.23_beat-s10.1-touch.png | 30.23 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 89, ig 0); text checked by eye | PASS: 'touch' red box; OLD USB 2.0 PLUG callout; the four contacts meet the springs. |
| 41_t31.60_beat-s10.2-land.png | 31.60 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 0, bottom 0, edge 124, ig 8); text checked by eye | PASS: 'old speed.' 'pins 5-9' and 'pins 1-4' tags; the move out starts (smooth blur). |
| 42_t32.40_shot-s11-studio.png | 32.40 s | PASS | PASS: 'And' the blue port at eye level, real shell and tongue. |
| 43_t33.27_beat-s11.1-swatch.png | 33.27 s | WARN: bright pixels at the left/right edge (248): possible cut-off | PASS: 'Pantone' the swatch card stands up beside the port. |
| 44_t34.03_beat-s11.2-c.png | 34.03 s | WARN: bright pixels at the left/right edge (235): possible cut-off; bright pixels in the right IG column (25513) | PASS: '300 C,' the card reads 300 C / #005EB8. |
| 45_t35.10_beat-s11.3-page.png | 35.10 s | WARN: bright pixels in the right IG column (5135) | PASS: 'USB-IF' our typeset page standing on the desk, the title whole; 'Typeset from compliance.usb.org'. |
| 46_t35.77_beat-s11.4-hi.png | 35.77 s | WARN: bright pixels in the right IG column (4862) | PASS: 'recommendation' highlighter on 'recommended'. |
| 47_t36.77_beat-s11.5-info.png | 36.77 s | WARN: bright pixels in the right IG column (3834) | PASS: 'not a' the whip-pan to the charging ports has begun (intended blur). |
| 48_t37.50_shot-s12-studio.png | 37.50 s | PASS | PASS: 'Yellow' the yellow and red inserts in the panel, bolt icons, a plug in the yellow port. |
| 49_t38.10_beat-s12.1-red.png | 38.10 s | PASS | PASS: 'red' red box. |
| 50_t39.03_beat-s12.2-land.png | 39.03 s | PASS | PASS: 'Usually' 'A maker convention, not a USB rule'. |
| 51_t40.40_beat-s12.3-phone.png | 40.40 s | PASS | PASS: 'charging' the phone lying on the desk, whole, its cable from the yellow port, lock screen 7:42 and the charge bar. |
| 52_t41.00_beat-s12.4-led.png | 41.00 s | WARN: bright pixels at the left/right edge (76): possible cut-off | PASS: 'asleep.' the charge percentage counting; panel and LED top left. |
| 53_t41.70_shot-s13-unspool.png | 41.70 s | PASS | PASS: CTA: phone with the viewfinder over the notes and the USB sketch. |
| 54_t42.70_beat-s13.1-ui2.png | 42.70 s | PASS | PASS: CTA reel card. |
| 55_t43.93_beat-s13.2-ui3.png | 43.93 s | PASS | PASS: CTA quiz, three options readable. |
| 56_t45.00_beat-s13.3-ui4.png | 45.00 s | PASS | PASS: CTA: correct answer highlighted. |
| 57_t45.33_shot-s14-studio.png | 45.33 s | PASS | PASS: 'Now,' back to the hook framing with the hand and the blue plug (loop). |
| 58_t45.67_beat-s14.0-land.png | 45.67 s | PASS | PASS: drift. |
| 59_t46.67_beat-s14.1-land.png | 46.67 s | PASS | PASS: 'blue?' end. |
| 60_t47.30_last.png | 47.30 s | PASS | PASS: last frame matches the hook framing: loops cleanly. |

### Visual review notes

I looked at every still in frames/ by hand (no Claude key), plus the 3D layer's own stills (render/preview3d) and composite previews. The objects are real three.js meshes (lib/3d): perspective camera, PBR materials, soft shadows, depth of field and sub-frame motion blur. The captions, callouts, pin tags, readouts, tags, Spool and the CTA are 2D.

Checks over the whole video:
- Blackdetect (d=0.1, pix_th=0.1): no black segments (see the report).
- Safe zones: captions are in the band. Callouts, pin tags and readouts sit under it and above y 1500.
- Macro beats (s2, s3, s6, s8, s10) use the full frame height by owner decision. Spool is hidden there, and the picture runs through the bottom band with no text in it.
- No logo, no real person and no maker name anywhere. The hand in s1/s14 is our generic 3D model.


## Detail count per beat (3D remake), counted on the stills as in r9/detail-notes.md

Counts are approximate (+/- 10 %). The earlier 2D counts come from the previous visual review and the report.

| Beat | What is real 3D on screen | New (3D) | Old (2D) |
|---|---|---|---|
| O1 hook (0-2.3 s) | Panel chamfer, deck seam, ~40 keycaps. USB 2.0 port (rim, shell, tongue, 4 contacts). Blue port (rim, shell, tongue, blades, springs). USB-C (shell, plate). Jack. 8 vent slats. The held plug (shell, 2 windows, insert, overmould, 7 ribs, strain relief, cable). The desk plug (same). The hand (palm, tendons, 4 fingers, thumb, nails, creases, sleeve). Walnut grain, sheen, contact shadows. | ~90 | 34 |
| O2 into the port (2.3-4.4) | Shell lip and sheet edges, flared mouth, tabs, tongue faces with clearcoat, 5 blades, 4 springs behind, cavity AO, panel, callout, tag | ~30 | 30 |
| O3 x-ray (4.4-9.0) | Glass case, glass shell with edges, tongue, 4 springs, 5 blades, 9 tails, 4 legs, plated holes, ~15 traces, ~20 vias, pours, J1/1/USB3.0 silkscreen, lit VBUS/GND/D traces, 4 pin tags, callout, tag | ~65 | 55 |
| O4 controller (9.0-14.8) | U7 QFN with marking and pads, Y1, D5, F1, FB1, C21/C22/C31-C33, R9, TP1-3, H1, ~70 0402 parts with end caps, ~40 vias, the D pair with serpentines, 60 packet capsules, silkscreen, readout | ~100 | 95 |
| O8 drain/cable end (22.8-25.7) | Jacket wall, 192 braid wires (1), foil, ~70 filler threads (1), 2 pair foils, 2 drain wires, 4 SDP conductors with 7-strand cores, UTP pair, VBUS, GND, desk, plug behind, callout, tag | ~26 (+ strands, braid) | 26 |
| O10 cutaway (29.2-32.2) | Sectioned shell, tongue section, springs, blades, board slice, panel bars, old plug (shell, insert, 4 contacts, overmould), touch glow, no-contact markers, callout, 2 tags | ~34 | 33 |
| O12 page and swatch (32.2-37.3) | Page with curl and shadow, ~14 typeset lines, 2 highlights, swatch card, port, panel, desk | ~24 | 22 |
| O13 charging ports and phone (37.3-41.5) | Yellow and red receptacles (shell, tongue, contacts), bolt icons, LED, plug, two cables, phone (glass, frame, lock screen with time, date, battery, %), swatch, keys, desk | ~42 | 40 |
| O14 end (45.2-47.3) | As O1 | ~90 | 30 |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS | - | - |
| 2 | PASS (visual review pending) | - | - |
| 3 | PASS | - | - |
| 4 | PASS | - | - |
