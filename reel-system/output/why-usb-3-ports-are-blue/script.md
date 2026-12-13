# Why USB 3 ports are blue

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY). Owner request: "Use this to practice your detail look at every frame" (owner reference #8). The reference sets only the quality bar, the shot types and the pacing; this script, its order and its wording are our own, written from the USB 3.0 specification and USB-IF's compliance page. Length is about 47 s because the owner asked for 40-50 s for this one (script.md's usual target is 25-35 s).

## Hook options
1. "Why are some USB ports blue?" (pattern 5, direct question) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "That blue plastic is hiding five pins." (curiosity gap) - scores: stop 4, truth 5, speed 4, visual 5, loop 3 = 21
3. "Your blue USB port is ten times faster." (shocking stat) - scores: stop 5, truth 4, speed 4, visual 4, loop 3 = 20 (signalling rate only; "faster" overstates real copies)
**Chosen:** 1. Six words, the question everyone has looked at, the payload "blue" lands by about 1.2 s, and frame 0 shows exactly that: a black port and a blue port side by side, the camera already pushing toward the blue one. The last line "Now, which of your ports is blue?" runs straight back into it.
**Formula:** hook-setup-payoff: the five extra pins, the four old ones and their half-duplex pair, the second row and its dual-simplex pairs, the drain ground, the speed, why old plugs fall back, then the twist (the blue is only a recommendation) and the yellow/red footnote.

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | Why are some USB ports blue? | [1][2] |
| 2 | setup | Blue marks five extra pins. | [1] |
| 3 | payoff | Every USB-A port has four: power, ground, and one data pair. | [1] |
| 4 | payoff | That pair takes turns, one direction at a time. | [1] |
| 5 | payoff | Top speed: 480 megabits a second. | [1] |
| 6 | payoff | USB 3.0 adds a second row near the opening. | [1] |
| 7 | payoff | Two new pairs: one only sends, one only receives, both at once. | [1][3] |
| 8 | payoff | The fifth pin grounds the drain wires in their shields. | [1] |
| 9 | payoff | That's 5 gigabits a second, about ten times faster. | [1] |
| 10 | payoff | Old plugs never touch that row, so you get the old speed. | [1][3] |
| 11 | twist | And the blue? Pantone 300 C, a USB-IF recommendation, not a rule. | [2] |
| 12 | payoff | Yellow or red ports? Usually the maker's sign for charging while asleep. | [4][5] |
| 13 | cta | Snap your notes, and Unspool turns them into reels and quizzes. | [-] |
| 14 | loop | Now, which of your ports is blue? | [-] |

## Voice text
Why are some USB ports blue? Blue marks five extra pins. Every USB-A port has four: power, ground, and one data pair. That pair takes turns, one direction at a time. Top speed: 480 megabits a second. USB 3.0 adds a second row near the opening. Two new pairs: one only sends, one only receives, both at once. The fifth pin grounds the drain wires in their shields. That's 5 gigabits a second, about ten times faster. Old plugs never touch that row, so you get the old speed. And the blue? Pantone 300 C, a USB-IF recommendation, not a rule. Yellow or red ports? Usually the maker's sign for charging while asleep. Snap your notes, and Unspool turns them into reels and quizzes. Now, which of your ports is blue?

## Notes on accuracy
- Line 2: "five extra pins": spec 5.3.1.1, two differential pairs plus GND_DRAIN. "Blue marks" = the colour is the recommended way to tell them apart (line 11 qualifies it).
- Line 3: USB-A (Standard-A) has VBUS, D-, D+, GND. "one data pair" = D- and D+.
- Line 4: USB 2.0 is "half-duplex two-wire differential signaling" with "negotiated directional bus transitions" (spec Table 3-1). Both wires carry one signal (differential), so the picture shows the pair lighting together, the direction arrow flipping.
- Line 5: high-speed 480 Mbps (Table 3-1). On screen "480 Mb/s", footnote "signalling rate".
- Line 6: the five SuperSpeed blades sit toward the front of the receptacle, the USB 2.0 springs toward the back (5.3.1.1).
- Line 7: dual simplex: SSTX pair transmits, SSRX pair receives, simultaneous (Table 3-1, Table 5-2; TX/RX from the host's side).
- Line 8: GND_DRAIN terminates the drain wires of the shielded differential pairs (5.3.1.1, 5.4.1).
- Line 9: 5.0 Gbps; 5000/480 = 10.4, "about ten times" (signalling rate).
- Line 10: a USB 2.0 Standard-A plug fits a USB 3.0 receptacle (5.2.1.1) but has no SuperSpeed beams, so the blades are never touched and the link is USB 2.0. (The same happens with a USB 3.0 plug in an old black port; not spoken.)
- Line 11: USB-IF compliance update 78 (June 2011): Pantone 300C "recommended"; certification only requires that users can tell the ports apart. "Not a rule" = informational, not mandatory.
- Line 12: Extron white paper: sleep-and-charge ports "usually labeled or use a color coded yellow or red"; Engadget: a manufacturer convention, not a standard. "charging while asleep" = while the laptop sleeps or is off.
- Line 13: house CTA with the snap line (brand/ads rule).

## Sources
1. HP, Intel, Microsoft, NEC, ST-NXP, TI (2008). Universal Serial Bus 3.0 Specification, Revision 1.0. https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf
2. USB-IF (2011). USB-IF Compliance Updates, 78: Blue Pantone (color) in USB 3.0 Connectors. https://compliance.usb.org/index.asp?Format=Standard&UpdateFile=USB3
3. Microchip Developer Help (2025). SuperSpeed USB. https://developerhelp.microchip.com/xwiki/bin/view/applications/usb/speeds-specs/superspeed/
4. Extron (2017). Understanding USB in Professional AV Environments (white paper). https://www.chariotgroup.com/wp-content/uploads/2021/01/usb_white_paper_Extron.pdf
5. Godwin, T. (2026). Why some USB ports are yellow (and less common than others). Engadget. https://www.engadget.com/2312464/why-some-usb-ports-yellow-less-common/
