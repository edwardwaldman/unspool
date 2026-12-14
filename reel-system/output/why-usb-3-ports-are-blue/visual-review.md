# Visual review: why-usb-3-ports-are-blue (real-3D remake, 2026-12-14)

I looked at every still in frames/ by hand (no Claude key), plus the 3D layer's own stills (render/preview3d) and composite previews. The objects are real three.js meshes (lib/3d): perspective camera, PBR materials, soft shadows, depth of field and sub-frame motion blur. The captions, callouts, pin tags, readouts, tags, Spool and the CTA are 2D.

Checks over the whole video:
- Blackdetect (d=0.1, pix_th=0.1): no black segments (see the report).
- Safe zones: captions are in the band. Callouts, pin tags and readouts sit under it and above y 1500.
- Macro beats (s2, s3, s6, s8, s10) use the full frame height by owner decision. Spool is hidden there, and the picture runs through the bottom band with no text in it.
- No logo, no real person and no maker name anywhere. The hand in s1/s14 is our generic 3D model.

- 00_t0.00_start.png: PASS - frame 0 is a payload frame: the 3D laptop side panel at desk level (USB 2.0, the blue USB 3.0, USB-C, jack, vents), the plug and cable on the walnut desk, keys behind; 'Why'.
- 01_t0.17_shot-s1-studio.png: PASS - the camera eases in; the generic hand brings the blue plug toward the blue port at the right.
- 02_t0.47_beat-s1.0-push.png: PASS - push: the hand and plug approach; DOF softens the far desk.
- 03_t0.50_0.5s.png: PASS - continuous motion, nothing clipped.
- 04_t0.87_beat-s1.1-land.png: PASS - 'USB' lands; Spool in; the plug's steel shell and windows read in perspective.
- 05_t1.00_1.0s.png: PASS - drift and orbit; contact shadows under the plugs.
- 06_t1.77_beat-s1.2-glow.png: PASS - 'blue?' blue key box; the blue insert glows in the port.
- 07_t2.50_shot-s2-studio.png: PASS - full-height dive face-on into the blue port: the steel shell lip, the blue tongue with five SuperSpeed blades as real geometry, the springs deeper; Spool hidden (macro beat).
- 08_t3.17_beat-s2.1-pins.png: PASS - 'five': blades light; SUPERSPEED ROW callout top right under the caption band.
- 09_t3.87_beat-s2.2-land.png: PASS - callout three lines; the panel below the mouth fills the lower frame (plain but clean).
- 10_t4.53_shot-s3-studio.png: PASS - x-ray: the case is glass; the receptacle's glass shell over the tongue on the green board, legs through the board; 'X-ray view' tag.
- 11_t5.53_beat-s3.1-port.png: PASS - same framing drifting; vias and traces under the mask.
- 12_t6.07_beat-s3.2-springs.png: PASS - 'four:' the four springs light cream.
- 13_t6.83_beat-s3.3-vbus.png: PASS - 'power,' VBUS spring and its trace red; USB 2.0 ROW callout; VBUS tag; red box.
- 14_t7.47_beat-s3.4-gnd.png: PASS - 'ground,' GND tag; GND spring white.
- 15_t8.30_beat-s3.5-data.png: PASS - 'data' D-/D+ springs cyan; D- / D+ tags.
- 16_t9.17_shot-s4-studio.png: PASS - pull back to U7 (etched marking), Y1, D5, C21/C22, TP1/TP2, J1, USB3.0 silkscreen; Spool back.
- 17_t9.93_beat-s4.1-turns.png: PASS - 'turns,' cyan packets on the D pair; D+ / D- PAIR callout.
- 18_t10.90_beat-s4.2-land.png: PASS - packets reverse; callout readable.
- 19_t11.93_shot-s5-studio.png: PASS - 'Top' push toward U7; 'Data shown as dots' tag.
- 20_t12.83_beat-s5.0-count.png: PASS - '480' gold box; readout counting (268) over the board, clear of parts' labels.
- 21_t14.20_beat-s5.1-land.png: PASS - 480 Mb/s with bar.
- 22_t14.93_shot-s6-studio.png: PASS - full height, down onto the receptacle; motion blur on the move is smooth (14 sub-frames).
- 23_t15.70_beat-s6.1-adds.png: PASS - '3.0' gold; blades under the glass shell.
- 24_t16.83_beat-s6.2-row.png: PASS - 'second' row lit; pin tags SSTX+ 9 ... inside the frame.
- 25_t17.60_beat-s6.3-land.png: PASS - 'opening.' pull back; pin tags kept above y 1500 and inside the edges.
- 26_t18.23_shot-s7-studio.png: PASS - board and U7 again.
- 27_t18.60_beat-s7.1-pairs.png: PASS - SUPERSPEED PAIRS callout.
- 28_t19.90_beat-s7.2-tx.png: PASS - 'sends,' TX traces orange with serpentines; orange box.
- 29_t21.20_beat-s7.3-rx.png: PASS - 'receives,' RX violet; violet box.
- 30_t22.00_beat-s7.4-both.png: PASS - 'both' both pairs lit.
- 31_t22.97_shot-s8-studio.png: PASS - full height onto the blades in pair colours.
- 32_t23.43_beat-s8.0-pin7.png: PASS - 'pin' GND_DRAIN tag; the whip to the cable has begun (intended motion blur).
- 33_t24.27_beat-s8.1-cable.png: PASS - 'drain' the cut cable end in 3D: jacket, braid wires, foil, the two foil-wrapped pairs with drain wires, power, ground and the UTP pair; DRAIN WIRE callout.
- 34_t25.03_beat-s8.2-foil.png: PASS - 'shields' foils glow; callout three lines.
- 35_t25.87_shot-s9-studio.png: PASS - 'That's' the cut end mid-frame with the cable running off; the USB 2.0 readout starts under it.
- 36_t26.57_beat-s9.1-gb.png: PASS - '5' gold box; 480 Mb/s vs 4.3 Gb/s counting, beside the section; 'Cut cable · spec colours'.
- 37_t27.17_beat-s9.2-second.png: PASS - 5 Gb/s landed with its bar and '10.4x the signalling rate'.
- 38_t28.10_beat-s9.3-ten.png: PASS - 'ten' both SDP pairs glow in the section.
- 39_t29.33_shot-s10-studio.png: PASS - full height: the real cutaway, a sectioned receptacle in the panel with an old USB 2.0 plug sliding in.
- 40_t30.23_beat-s10.1-touch.png: PASS - 'touch' red box; OLD USB 2.0 PLUG callout; the four contacts meet the springs.
- 41_t31.60_beat-s10.2-land.png: PASS - 'old speed.' 'pins 5-9' and 'pins 1-4' tags; the move out starts (smooth blur).
- 42_t32.40_shot-s11-studio.png: PASS - 'And' the blue port at eye level, real shell and tongue.
- 43_t33.27_beat-s11.1-swatch.png: PASS - 'Pantone' the swatch card stands up beside the port.
- 44_t34.03_beat-s11.2-c.png: PASS - '300 C,' the card reads 300 C / #005EB8.
- 45_t35.10_beat-s11.3-page.png: PASS - 'USB-IF' our typeset page standing on the desk, the title whole; 'Typeset from compliance.usb.org'.
- 46_t35.77_beat-s11.4-hi.png: PASS - 'recommendation' highlighter on 'recommended'.
- 47_t36.77_beat-s11.5-info.png: PASS - 'not a' the whip-pan to the charging ports has begun (intended blur).
- 48_t37.50_shot-s12-studio.png: PASS - 'Yellow' the yellow and red inserts in the panel, bolt icons, a plug in the yellow port.
- 49_t38.10_beat-s12.1-red.png: PASS - 'red' red box.
- 50_t39.03_beat-s12.2-land.png: PASS - 'Usually' 'A maker convention, not a USB rule'.
- 51_t40.40_beat-s12.3-phone.png: PASS - 'charging' the phone lying on the desk, whole, its cable from the yellow port, lock screen 7:42 and the charge bar.
- 52_t41.00_beat-s12.4-led.png: PASS - 'asleep.' the charge percentage counting; panel and LED top left.
- 53_t41.70_shot-s13-unspool.png: PASS - CTA: phone with the viewfinder over the notes and the USB sketch.
- 54_t42.70_beat-s13.1-ui2.png: PASS - CTA reel card.
- 55_t43.93_beat-s13.2-ui3.png: PASS - CTA quiz, three options readable.
- 56_t45.00_beat-s13.3-ui4.png: PASS - CTA: correct answer highlighted.
- 57_t45.33_shot-s14-studio.png: PASS - 'Now,' back to the hook framing with the hand and the blue plug (loop).
- 58_t45.67_beat-s14.0-land.png: PASS - drift.
- 59_t46.67_beat-s14.1-land.png: PASS - 'blue?' end.
- 60_t47.30_last.png: PASS - last frame matches the hook framing: loops cleanly.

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
