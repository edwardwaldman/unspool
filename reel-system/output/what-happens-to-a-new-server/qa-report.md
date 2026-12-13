# QA report: what-happens-to-a-new-server

**Result: PASS** (round 3; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T20:27Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 44.40 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 57 element(s) across 15 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.93 s (from 10.20 s) |
| WARN | new beat every 1.5 s | 2 gap(s) over 1.5 s: 6.60-8.13 s (1.53 s); 10.20-12.13 s (1.93 s) |
| WARN | beats >= 0.25 s apart | 9.97/10.20 s; 19.37/19.57 s; 21.57/21.70 s; 25.30/25.43 s; 25.43/25.67 s; 28.13/28.23 s; 42.67/42.83 s |
| PASS | visual change before 0.5 s | at 0.30 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 8 words: "How fast do strangers find a secret server?" |
| PASS | hook payload word by 1.2 s | "strangers" at 0.74 s |
| PASS | ends 0.2 s after the last word | video 1332 frames, last word ends 44.17 s -> expected 1332 |
| PASS | length 25-60 s | 44.40 s |
| WARN | sfx no denser than 1 per 1.5 s | 10 sfx requested, 2 closer than 1.5 s (the mixer drops those); ~1 per 4.4 s |
| PASS | layout: mascot poses exist | 31 cue(s); poses: off, point, shrug, hold, think, open-palm, lean, point-up, facepalm, stop, thumbs-up, wave |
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
| PASS | music 18-22 dB under voice | voice -24.39 LUFS, music stem -44.39 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 3 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 8 sfx: pop@4.033s, pop@6.167s, whoosh@8.133s, pop@12.867s, whoosh@15.3s, pop@20.567s, pop@26.833s, pop@32.2s |
| PASS | final loudness about -14 LUFS | -15.27 LUFS integrated, true peak -1.84 dBTP |
| PASS | true peak below -1 dBTP | -1.84 dBTP |

## 4. Stills (67 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **not stated**

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0 is a payload frame: rack server and stopwatch, caption 'How' in the band. |
| 01_t0.17_shot-s1-studio.png | 0.17 s | PASS | PASS: hook shot: server front with port row and stopwatch, nothing clipped. |
| 02_t0.47_beat-s1.0-tick.png | 0.47 s | PASS | PASS: stopwatch tick on the hook; digits readable. |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: 0.5 s: hook still moving, no empty frame. |
| 04_t0.90_beat-s1.1-strangers.png | 0.90 s | PASS | PASS: 'strangers' highlight; camera starts its pull-out toward the globe (no hard cut). |
| 05_t1.00_1.0s.png | 1.00 s | PASS | PASS: 1.0 s: pull-out continues, server shrinks toward the pin. |
| 06_t1.73_beat-s1.2-land.png | 1.73 s | PASS | PASS: globe lands: night-side Earth, faint land outlines from Natural Earth, city speckles, blue rim; pin 192.0.2.74 / srv-01 eu-west; ILLUSTRATION tag under the globe. |
| 07_t2.77_shot-s2-studio.png | 2.77 s | PASS | PASS: globe holds while it turns slowly; first red arcs reach the pin. |
| 08_t3.17_beat-s2.0-land.png | 3.17 s | PASS | PASS: arc flood starts; pin flashes on hits; arcs in the danger red, ILLUSTRATION still visible. |
| 09_t4.20_beat-s2.1-show0.png | 4.20 s | PASS | PASS: arcs flood on 'one honeypot'; label clear of the caption band. |
| 10_t4.77_beat-s2.2-knock.png | 4.77 s | PASS | PASS: camera dives back into the server (no hard cut); black backdrop fades out. |
| 11_t5.60_shot-s3-studio.png | 5.60 s | WARN: bright pixels at the left/right edge (2995): possible cut-off; bright pixels in the right IG column (1068) | PASS: stopwatch push-in: 52 s card with Sophos 2019 source; no black frames (floor cropped). |
| 12_t6.33_beat-s3.1-show0.png | 6.33 s | WARN: bright pixels at the left/right edge (2253): possible cut-off; bright pixels in the right IG column (3347) | PASS: 52 s spec card below the stopwatch, clear of the band. |
| 13_t6.77_beat-s3.2-land.png | 6.77 s | WARN: bright pixels at the left/right edge (101): possible cut-off | PASS: stopwatch face reads 0:52.0; server ports at the left edge, deliberate crop. |
| 14_t8.30_shot-s4-studio.png | 8.30 s | WARN: bright pixels in the right IG column (3729) | PASS: pull back to the rack front, 3/4 angle; failed-login terminal fades in behind. |
| 15_t8.87_beat-s4.0-map.png | 8.87 s | PASS | PASS: 13 / min card with source; terminal lines readable. |
| 16_t10.13_beat-s4.1-count.png | 10.13 s | PASS | PASS: login macro on port 22 (low, close angle): PORT 22 SSH label, red port. |
| 17_t10.37_beat-s4.2-land.png | 10.37 s | PASS | PASS: 13 / min stays; failed-password lines scroll behind; no overlap with the caption. |
| 18_t12.30_shot-s5-studio.png | 12.30 s | PASS | PASS: 'How?' wide shot, server alone; transition to the IPv4 floor. |
| 19_t13.03_beat-s5.0-scan.png | 13.03 s | PASS | PASS: IPv4 grid floor appears under the server; IPV4 SPACE label. |
| 20_t13.70_beat-s5.1-scan.png | 13.70 s | PASS | PASS: counter runs up to 4,294,967,296 with RFC 791 source. |
| 21_t14.33_beat-s5.2-land.png | 14.33 s | PASS | PASS: full IPv4 count lands on 'billion'. |
| 22_t15.47_shot-s6-studio.png | 15.47 s | PASS | PASS: scanner sweep begins, ONE SCANNER, ONE MACHINE timer. |
| 23_t15.80_beat-s6.0-log.png | 15.80 s | PASS | PASS: sweep paints the grid red; timer readable. |
| 24_t16.73_beat-s6.1-cert.png | 16.73 s | PASS | PASS: timer reaches about 45 min on 'minutes'; whole grid swept. |
| 25_t17.93_beat-s6.2-add.png | 17.93 s | PASS | PASS: cut-free move toward the certificate log on 'domain?'. |
| 26_t18.40_shot-s7-studio.png | 18.40 s | PASS | PASS: CERTIFICATE LOG panel face-on and frame-filling; example.com/.org/.net rows readable (fix for the dark 16-22 s section). |
| 27_t19.53_beat-s7.1-land.png | 19.53 s | PASS | PASS: TLS certificate card (Subject example.com) over the log on 'certificate'. |
| 28_t19.73_beat-s7.2-visit.png | 19.73 s | PASS | PASS: new row 412,983,879 example.com added with NEW tag on 'public log'. |
| 29_t20.73_beat-s7.3-show0.png | 20.73 s | PASS | PASS: 'Bots watch it': log still large, bot marker travels to the new row. |
| 30_t21.73_shot-s8-studio.png | 21.73 s | PASS | PASS: 'First visit': server front at a new angle (port macro, rz 10). |
| 31_t21.87_beat-s8.0-req.png | 21.87 s | PASS | PASS: ~6 min card with source; ports readable. |
| 32_t22.47_beat-s8.1-env.png | 22.47 s | PASS | PASS: server recedes, folder panels come in for the .env beat. |
| 33_t23.07_beat-s8.2-open.png | 23.07 s | PASS | PASS: /var/www/html folder and GET /.env request line; .ENV FILE label. |
| 34_t23.83_beat-s8.3-hi.png | 23.83 s | PASS | PASS: .env file opens: DB_HOST, DB_PASSWORD, API_KEY, MAIL_PASS masked. |
| 35_t24.50_mascot-m15-stop.png | 24.50 s | PASS | PASS: mascot stop pose; .env card clear of the band. |
| 36_t24.83_beat-s8.4-hi.png | 24.83 s | PASS | PASS: 'passwords and API keys' highlights on the masked lines. |
| 37_t25.47_shot-s9-studio.png | 25.47 s | WARN: bright pixels in the right IG column (327) | PASS: 'An open Docker API?': camera on top of the rack, container appears. |
| 38_t25.60_beat-s9.0-box.png | 25.60 s | WARN: bright pixels in the right IG column (221) | PASS: blue container :2375 rises; DOCKER API 2375 label. |
| 39_t25.83_beat-s9.1-lift.png | 25.83 s | WARN: bright pixels in the right IG column (204) | PASS: container lifts; label clear of the band. |
| 40_t27.00_beat-s9.2-show0.png | 27.00 s | WARN: bright pixels in the right IG column (151) | PASS: 75%+ card (Unit 42, 2021) over the rack top. |
| 41_t27.33_beat-s9.3-coins.png | 27.33 s | WARN: bright pixels in the right IG column (204) | PASS: coins rise beside the container on 'miners'. |
| 42_t28.30_shot-s10-studio.png | 28.30 s | PASS | PASS: pull back; brick firewall wall in front of the rack. |
| 43_t28.40_beat-s10.0-wall.png | 28.40 s | PASS | PASS: wall settles; UFW FIREWALL label. |
| 44_t28.80_beat-s10.1-pipe.png | 28.80 s | PASS | PASS: blue pipe routes round the wall to nat 8080 tag (Docker docs). |
| 45_t29.83_beat-s10.2-skip.png | 29.83 s | PASS | PASS: 'can skip': pipe lit, red probe dots pass through. |
| 46_t30.20_beat-s10.3-land.png | 30.20 s | PASS | PASS: UFW highlight; wall and pipe hold, nothing clipped. |
| 47_t31.57_shot-s11-studio.png | 31.57 s | PASS | PASS: 'Use SSH keys': wall fades, rack front at eye level. |
| 48_t31.83_beat-s11.0-key.png | 31.83 s | PASS | PASS: key slides into port 22 with id_ed25519 tag; SSH KEY label. |
| 49_t32.37_beat-s11.1-check.png | 32.37 s | WARN: bright pixels at the left/right edge (75): possible cut-off | PASS: green check on the key. |
| 50_t33.37_beat-s11.2-cross.png | 33.37 s | PASS | PASS: red cross on 'not passwords', placed above the rack, clear of the key. |
| 51_t34.10_shot-s12-studio.png | 34.10 s | WARN: bright pixels in the right IG column (1539) | PASS: terminal face-on (new zoom depth): ufw default deny commands readable. |
| 52_t34.83_beat-s12.1-solid.png | 34.83 s | PASS | PASS: 'Deny by default': solid wall rises in front of the rack. |
| 53_t35.50_mascot-m24-point.png | 35.50 s | PASS | PASS: mascot point pose; wall solid. |
| 54_t35.77_beat-s12.2-close.png | 35.77 s | PASS | PASS: 'Open only ports you need': wall goes translucent, only 22/80/443 shown open. |
| 55_t36.60_beat-s12.3-nmap.png | 36.60 s | WARN: bright pixels at the left/right edge (88): possible cut-off | PASS: nmap-style check; port macro, labels readable. |
| 56_t37.13_shot-s13-studio.png | 37.13 s | PASS | PASS: 'Keep .env out of your web folder': folders return. |
| 57_t38.03_beat-s13.1-move.png | 38.03 s | PASS | PASS: .env moves from /var/www/html to /home/app. |
| 58_t38.77_beat-s13.2-check.png | 38.77 s | WARN: bright pixels at the left/right edge (100): possible cut-off | PASS: green check on the move. |
| 59_t39.43_shot-s14-unspool.png | 39.43 s | PASS | PASS: phone CTA: notes snapped in the Unspool app (our own product). |
| 60_t40.43_beat-s14.1-ui2.png | 40.43 s | PASS | PASS: reel preview with server art in the phone. |
| 61_t41.87_beat-s14.2-ui3.png | 41.87 s | PASS | PASS: quiz card 'Why can a Docker port skip UFW?'. |
| 62_t42.50_beat-s14.3-ui4.png | 42.50 s | PASS | PASS: quiz answer highlighted. |
| 63_t42.83_shot-s15-studio.png | 42.83 s | PASS | PASS: loop-back: server and stopwatch, matching frame 0. |
| 64_t43.00_beat-s15.0-land.png | 43.00 s | PASS | PASS: 'server's' caption; stopwatch ticking. |
| 65_t43.40_beat-s15.1-land.png | 43.40 s | PASS | PASS: 'secret?' caption; nothing clipped. |
| 66_t44.37_last.png | 44.37 s | PASS | PASS: last frame matches the opening for the loop. |

### Visual review notes

Every still in frames/ and the 3 fps contact sheets looked at by hand (no Claude key). Globe land is Natural Earth (public domain), arcs are illustrative and tagged ILLUSTRATION; all IPs are documentation ranges and all domains example.*.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS (visual review pending) | - | - |
| 2 | PASS | - | - |
| 3 | PASS | - | - |
