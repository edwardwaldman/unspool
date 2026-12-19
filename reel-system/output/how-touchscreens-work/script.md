# How touchscreens work

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY). Owner request: "Recreate this too" (owner reference #6). The reference sets only the quality bar, the shot types and the pacing; this script, its order, its wording and its picture plan are our own, written from the sources below. Spool presents it in our own voice (same ElevenLabs voice as why-one-chip-laptops-are-fast).

## Hook options
1. "Why does a finger beat a pen?" (pattern 13, contest of familiar things + underdog question) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "Your phone ignores gloves. Your finger, never." (myth/twist) - scores: stop 4, truth 4, speed 4, visual 4, loop 3 = 19
3. "A raindrop can tap your phone for you." (curiosity gap) - scores: stop 5, truth 4, speed 3, visual 4, loop 2 = 18 (true only with "can", and it gives away the water beat)
**Chosen:** 1. Seven words, a contest between two things everyone owns (a fingertip and a plain ballpoint pen) with a strong verb ("beat"), the payload "finger" lands by 0.4 s, and it withholds the answer. Frame 0: a phone lying flat, the pen and the finger coming down on it side by side; the finger's tap lights a ring (green check) while the pen's tap does nothing (red cross). One thing to read: the check and the cross. Spool off until the explanation starts. The last line "So, back to that pen..." runs straight back into the hook.
**Formula:** hook-setup-payoff: the contest, the hidden grid, the charge at each crossing, the dip under a finger (with its size), finding the centre and multi-touch, why pen and wool lose, the glove fix, and water as the twist.

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | Why does a finger beat a pen? | [1][2] |
| 2 | setup | Even a wool glove loses. | [2][7] |
| 3 | payoff | Under the glass: a see-through grid of wires. | [1][2] |
| 4 | payoff | At every crossing, the phone sends a tiny charge and checks it, about a hundred times a second. | [1][4] |
| 5 | payoff | Your skin conducts. Near a crossing, it steals some charge, and the reading dips. | [1][3][5] |
| 6 | payoff | Less than one picofarad. | [3][1] |
| 7 | payoff | The phone finds the dip's centre: that's your tap. | [1] |
| 8 | payoff | Each crossing is read on its own, so two fingers can pinch. | [1][4] |
| 9 | payoff | Plastic and wool don't conduct. Nothing dips. | [2][6] |
| 10 | payoff | Touchscreen gloves hide metal thread in the fingertips. | [6][7] |
| 11 | twist | And water conducts, so raindrops can fake a tap. | [8][9] |
| 12 | cta | Snap your notes, and Unspool turns them into reels and quizzes. | [-] |
| 13 | loop | So, back to that pen... | [-] |

## Voice text
Why does a finger beat a pen? Even a wool glove loses. Under the glass: a see-through grid of wires. At every crossing, the phone sends a tiny charge and checks it, about a hundred times a second. Your skin conducts. Near a crossing, it steals some charge, and the reading dips. Less than one picofarad. The phone finds the dip's centre: that's your tap. Each crossing is read on its own, so two fingers can pinch. Plastic and wool don't conduct. Nothing dips. Touchscreen gloves hide metal thread in the fingertips. And water conducts, so raindrops can fake a tap. Snap your notes, and Unspool turns them into reels and quizzes. So, back to that pen...

## Notes on accuracy
- Line 3: projected-capacitive screens have two layers of transparent ITO electrodes at right angles (TB3064, IOP). "Wires" is the plain word for those electrode lines; the footnote says "Magnified illustration".
- Line 4: each crossing is a node; the controller drives pulses on one line and measures on the other, node by node, and compares with a no-touch baseline (TB3064). "About a hundred times a second": typical report rate 100 Hz on Microchip maXTouch controllers (mXT640UD, mXT1066T2); "tiny charge" = the transmit pulses.
- Line 5: the finger provides a coupled ground path that shunts away some of the injected current, so the measured mutual capacitance falls (TB3064, TI). The on-screen 100 -> 62 numbers are illustrative.
- Line 6: TI: "usually less than 1pF"; TB3064's example table: 0.5 to 1.0 pF for a strong touch. On screen "< 1 pF".
- Line 7: coarse position from the peak node, fine position from its neighbours (TB3064 interpolation) = the centre of the dip.
- Line 8: mutual measurements at every node allow several touches at once (TB3064; mXT640UD: up to 16).
- Line 9: IOP: glove material is an insulator so the screen won't respond; plastic is an insulator likewise. Simplified (thin gloves may partly work; Ocular Touch measured gloves from 0% to ~90%).
- Line 10: touchscreen gloves use conductive thread, metal or metal-coated (PPLD; IOP "electrically conducting fingertips"; Ocular Touch: "silver threads").
- Line 11: impure water conducts and can look like a light touch and cause false touches (AVR3002, EE Times/Cypress). "Can": controllers compensate for small drops.
- Line 12: house CTA with the snap line (brand/ads/README.md rule 0 and 4): take a picture of your notes -> reels and quizzes, unspool.cc on the phone. 11 words (the house line, longer than script.md's 8 for the CTA, required by the ad rule).
- No brand of phone is named or drawn; the phone UI is our own generic drawing.

## Sources
1. Microchip, O'Connor, T. (2010). TB3064: mTouch Projected Capacitive Touch Screen Sensing Theory of Operation. https://ww1.microchip.com/downloads/en/DeviceDoc/93064A.pdf
2. Institute of Physics. Touchscreen. https://www.iop.org/explore-physics/physics-around-you/technology-our-lives/touchscreen
3. Texas Instruments. CapTIvate Technology Guide: Capacitive Sensing Basics. https://software-dl.ti.com/msp430/msp430_public_sw/mcu/msp430/MSP430Ware/3_70_00_05/exports/MSP430Ware_3_70_00_05/captivate/docs/users_guide/html/ch_basics.html
4. Microchip. mXT640UD and mXT1066T2 maXTouch touchscreen controller datasheets. https://www.microchip.com/content/dam/mchp/documents/HMID/ProductDocuments/DataSheets/mXT640UD_Touchscreen_Controller_Product_Datasheet.pdf
5. MIT School of Engineering (2011). How do touch-sensitive screens work? https://engineering.mit.edu/ask-an-engineer/how-do-touch-sensitive-screens-work
6. Pikes Peak Library District. Take and Make: Touchscreen Gloves. https://ppld.librarymarket.com/sites/default/files/2021-11/Touchscreen%20Gloves%20Take%20and%20Make.pdf
7. Gray, T. Designing Touch Panels to Work with Gloves (Ocular Touch white paper). http://www.ocular.robertcardwell.com/library/papers/designing_for_gloves.pdf
8. Microchip (Atmel). AVR3002: Moisture Tolerant QTouch Design. https://ww1.microchip.com/downloads/aemDocuments/documents/OTH/ApplicationNotes/ApplicationNotes/doc42017.pdf
9. Anderson, E. (2012). The basics of waterproofing capacitive touchscreens. EE Times. https://www.eetimes.com/the-basics-of-waterproofing-capacitive-touchscreens/
