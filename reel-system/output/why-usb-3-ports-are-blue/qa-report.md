# QA report: why-usb-3-ports-are-blue

**Result: PASS** (round 3; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T22:31Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 47.33 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 45 element(s) across 14 shot(s) found in refs.md |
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
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels at the left/right edge (179): possible cut-off | PASS: frame 0 is a payload frame: the laptop's side panel at desk level, black and blue USB-A ports side by side, a USB plug on the walnut desk; 'Why' in the caption band; Spool enters later (cue 'off'). |
| 01_t0.17_shot-s1-studio.png | 0.17 s | WARN: bright pixels at the left/right edge (180): possible cut-off | PASS: hook push-in already moving; ports readable, nothing clipped. |
| 02_t0.47_beat-s1.0-push.png | 0.47 s | WARN: bright pixels at the left/right edge (187): possible cut-off | PASS: beat 'push': blue insert glow pulses, camera still easing in. |
| 03_t0.50_0.5s.png | 0.50 s | WARN: bright pixels at the left/right edge (199): possible cut-off | PASS: 0.5 s: camera move visible, no empty frame. |
| 04_t0.87_beat-s1.1-land.png | 0.87 s | WARN: bright pixels at the left/right edge (206): possible cut-off; bright pixels in the right IG column (169) | PASS: camera lands on the hook framing; 'USB' caption. |
| 05_t1.00_1.0s.png | 1.00 s | WARN: bright pixels at the left/right edge (209): possible cut-off; bright pixels in the right IG column (181) | PASS: 1.0 s: drift, Spool in, ports crisp. |
| 06_t1.77_beat-s1.2-glow.png | 1.77 s | WARN: bright pixels at the left/right edge (202): possible cut-off | PASS: 'blue?' key word in the blue box; blue insert glows. |
| 07_t2.50_shot-s2-studio.png | 2.50 s | PASS | PASS: dive face on into the blue port: steel shell, retention tabs, blue tongue, gold contacts; tag 'Illustration · not to scale'. |
| 08_t3.17_beat-s2.1-pins.png | 3.17 s | PASS | PASS: 'five': front-row blades light ice blue one by one; SUPERSPEED ROW callout top right, clear of captions. |
| 09_t3.87_beat-s2.2-land.png | 3.87 s | PASS | PASS: all five blades lit; callout three lines; nothing in the IG column but panel texture. |
| 10_t4.53_shot-s3-studio.png | 4.53 s | WARN: bright pixels in the right IG column (1306) | PASS: x-ray: deck and panel fade, board and receptacle from above; glass shell, tongue, springs, blades, J1 silkscreen. |
| 11_t5.53_beat-s3.1-port.png | 5.53 s | WARN: bright pixels in the right IG column (1417) | PASS: beat 'port': same framing drifting; silkscreen USB3.0 and pin-1 mark readable. |
| 12_t6.07_beat-s3.2-springs.png | 6.07 s | WARN: bright pixels in the right IG column (1485) | PASS: 'four:' springs light; USB 2.0 ROW callout. |
| 13_t6.83_beat-s3.3-vbus.png | 6.83 s | WARN: bright pixels in the right IG column (1152) | PASS: 'power,' VBUS spring and trace red; VBUS 1 tag; red caption box matches. |
| 14_t7.47_beat-s3.4-gnd.png | 7.47 s | WARN: bright pixels in the right IG column (1121) | PASS: 'ground,' GND spring white, GND 4 tag. |
| 15_t8.30_beat-s3.5-data.png | 8.30 s | WARN: bright pixels in the right IG column (884) | PASS: 'data' D-/D+ springs and traces cyan, tags D- 2 / D+ 3. |
| 16_t9.17_shot-s4-studio.png | 9.17 s | PASS | PASS: pull back to the controller U7: designators, vias, crystal, traces; no black frame during the move. |
| 17_t9.93_beat-s4.1-turns.png | 9.93 s | PASS | PASS: 'turns,' cyan packets run one way then the other; D+ / D- PAIR callout. |
| 18_t10.90_beat-s4.2-land.png | 10.90 s | PASS | PASS: packets reverse; callout three lines readable. |
| 19_t11.93_shot-s5-studio.png | 11.93 s | PASS | PASS: 'Top' pushing toward U7; tag 'Data shown as dots · not real speed'. |
| 20_t12.83_beat-s5.0-count.png | 12.83 s | PASS | PASS: '480' readout counting (268) top-left under the caption band; key box gold. |
| 21_t14.20_beat-s5.1-land.png | 14.20 s | PASS | PASS: 480 Mb/s with bar and 'one data pair, half duplex'. |
| 22_t14.93_shot-s6-studio.png | 14.93 s | WARN: bright pixels in the right IG column (301) | PASS: 'USB' back down onto the receptacle; springs dimmed. |
| 23_t15.70_beat-s6.1-adds.png | 15.70 s | WARN: bright pixels in the right IG column (329) | PASS: '3.0 adds' blades about to light; 3.0 in gold. |
| 24_t16.83_beat-s6.2-row.png | 16.83 s | WARN: bright pixels in the right IG column (347) | PASS: 'second' row lit ice blue; five pin tags SSTX+ 9 ... SSRX- 5 below. |
| 25_t17.60_beat-s6.3-land.png | 17.60 s | PASS | PASS: 'opening.' pull back starts; tags fading. |
| 26_t18.23_shot-s7-studio.png | 18.23 s | PASS | PASS: 'Two' board with U7 again; nothing clipped. |
| 27_t18.60_beat-s7.1-pairs.png | 18.60 s | PASS | PASS: 'pairs:' SUPERSPEED PAIRS callout. |
| 28_t19.90_beat-s7.2-tx.png | 19.90 s | PASS | PASS: 'sends,' TX traces and blades orange, orange packets outbound; caption box orange. |
| 29_t21.20_beat-s7.3-rx.png | 21.20 s | PASS | PASS: 'receives,' RX violet, violet packets inbound; violet box. |
| 30_t22.00_beat-s7.4-both.png | 22.00 s | WARN: bright pixels at the left/right edge (89): possible cut-off | PASS: 'both' both pairs running. |
| 31_t22.97_shot-s8-studio.png | 22.97 s | PASS | PASS: 'The' onto the receptacle; pins lit in pair colours. |
| 32_t23.43_beat-s8.0-pin7.png | 23.43 s | PASS | PASS: 'pin 7' GND_DRAIN lit; motion blur because the whip to the cable starts here (intended, 0.3 s). |
| 33_t24.27_beat-s8.1-cable.png | 24.27 s | WARN: bright pixels at the left/right edge (78): possible cut-off; bright pixels in the right IG column (2130) | PASS: 'drain' the cable's cut end in a loupe: braid ring, filler, two foil-wrapped pairs with drain wires lit, power and UTP wires; DRAIN WIRE callout. |
| 34_t25.03_beat-s8.2-foil.png | 25.03 s | WARN: bright pixels at the left/right edge (103): possible cut-off; bright pixels in the right IG column (3063) | PASS: 'shields' foils glow; callout three lines. |
| 35_t25.87_shot-s9-studio.png | 25.87 s | WARN: bright pixels in the right IG column (642) | PASS: 'That's' pull back for readouts; 480 starting. |
| 36_t26.57_beat-s9.1-gb.png | 26.57 s | WARN: bright pixels in the right IG column (660) | PASS: '5 gigabits' 480 Mb/s vs 4.3 Gb/s counting; tag 'Cross-section · spec colours'. |
| 37_t27.17_beat-s9.2-second.png | 27.17 s | WARN: bright pixels in the right IG column (614) | PASS: 5 Gb/s landed with bar and '10.4x the signalling rate'. |
| 38_t28.10_beat-s9.3-ten.png | 28.10 s | WARN: bright pixels at the left/right edge (105): possible cut-off; bright pixels in the right IG column (640) | PASS: 'ten' same, pairs glowing in the section. |
| 39_t29.33_shot-s10-studio.png | 29.33 s | WARN: bright pixels in the right IG column (458) | PASS: 'Old' cutaway card: CUTAWAY · SIDE VIEW, plug sliding in. |
| 40_t30.23_beat-s10.1-touch.png | 30.23 s | WARN: bright pixels in the right IG column (414) | PASS: 'touch' plug contacts meet the springs (flash), red 'no contact' under pins 5-9; red key box. |
| 41_t31.60_beat-s10.2-land.png | 31.60 s | WARN: bright pixels in the right IG column (420) | PASS: 'old speed.' card holds; 'Not to scale'. |
| 42_t32.40_shot-s11-studio.png | 32.40 s | WARN: bright pixels at the left/right edge (312): possible cut-off; bright pixels in the right IG column (1631) | PASS: 'And' back to the blue port, eye level; panel continuous (no seams). |
| 43_t33.27_beat-s11.1-swatch.png | 33.27 s | WARN: bright pixels at the left/right edge (201): possible cut-off; bright pixels in the right IG column (2170) | PASS: 'Pantone' swatch rises. |
| 44_t34.03_beat-s11.2-c.png | 34.03 s | WARN: bright pixels at the left/right edge (204): possible cut-off; bright pixels in the right IG column (2174) | PASS: '300 C,' swatch reads 300 C / #005EB8; blue key box. |
| 45_t35.10_beat-s11.3-page.png | 35.10 s | WARN: bright pixels at the left/right edge (115): possible cut-off; bright pixels in the right IG column (9884) | PASS: 'USB-IF' our typeset page rises: title, Mandate, Effective Date, quoted lines; tag 'Typeset from compliance.usb.org'. |
| 46_t35.77_beat-s11.4-hi.png | 35.77 s | WARN: bright pixels at the left/right edge (107): possible cut-off; bright pixels in the right IG column (10289) | PASS: 'recommendation' highlighter on 'recommended'. |
| 47_t36.77_beat-s11.5-info.png | 36.77 s | WARN: bright pixels at the left/right edge (4006): possible cut-off; bright pixels in the right IG column (1270) | PASS: 'not a' second highlight on 'Informational'. |
| 48_t37.50_shot-s12-studio.png | 37.50 s | WARN: bright pixels at the left/right edge (250): possible cut-off | PASS: 'Yellow' pan to the charging ports; yellow and red inserts glow, battery-bolt icons, moon. |
| 49_t38.10_beat-s12.1-red.png | 38.10 s | WARN: bright pixels at the left/right edge (240): possible cut-off | PASS: 'red' red key box; panel clean. |
| 50_t39.03_beat-s12.2-land.png | 39.03 s | WARN: bright pixels at the left/right edge (239): possible cut-off | PASS: 'Usually' tag 'A maker convention, not a USB rule'. |
| 51_t40.40_beat-s12.3-phone.png | 40.40 s | PASS | PASS: 'charging' phone on the desk, cable from the yellow port, lock screen 7:42 Charging. |
| 52_t41.00_beat-s12.4-led.png | 41.00 s | WARN: bright pixels at the left/right edge (125): possible cut-off | PASS: 'asleep.' sleep LED on under the moon icon; percentage counting. |
| 53_t41.70_shot-s13-unspool.png | 41.70 s | PASS | PASS: CTA: phone with the camera viewfinder over the notes and our USB sketch. |
| 54_t42.70_beat-s13.1-ui2.png | 42.70 s | PASS | PASS: CTA: 'Unspool' reel card with the blue-port art. |
| 55_t43.93_beat-s13.2-ui3.png | 43.93 s | PASS | PASS: CTA: quiz screen, three options readable. |
| 56_t45.00_beat-s13.3-ui4.png | 45.00 s | PASS | PASS: CTA: correct answer highlighted. |
| 57_t45.33_shot-s14-studio.png | 45.33 s | WARN: bright pixels at the left/right edge (379): possible cut-off; bright pixels in the right IG column (261) | PASS: 'Now,' back to frame 0's framing (loop). |
| 58_t45.67_beat-s14.0-land.png | 45.67 s | WARN: bright pixels at the left/right edge (218): possible cut-off; bright pixels in the right IG column (289) | PASS: same framing, drift. |
| 59_t46.67_beat-s14.1-land.png | 46.67 s | WARN: bright pixels at the left/right edge (231): possible cut-off; bright pixels in the right IG column (203) | PASS: 'blue?' end. |
| 60_t47.30_last.png | 47.30 s | WARN: bright pixels at the left/right edge (205): possible cut-off; bright pixels in the right IG column (178) | PASS: last frame matches the first: loops cleanly. |

### Visual review notes

Every still in frames/ and the contact sheets looked at by hand (no Claude key), plus 1 fps sheets of final.mp4. Blackdetect (d=0.1, pix_th=0.1): no black segments. Safe zones: captions in the band, callouts and readouts under it, Spool bottom-left with nothing of the stage behind it; the right-hand IG column carries only scene texture (no text). No logo, no real person, no maker name anywhere.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS (visual review pending) | - | - |
| 2 | PASS (visual review pending) | - | - |
| 3 | PASS | - | - |
