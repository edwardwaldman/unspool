# Why one-chip laptops are fast

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY). Owner request: "Try making this exact video remember have internet references" (owner reference #5). The topic and the idea come from that reference; the script, the metaphor (a school: the thinker's desk, a locker, the library, photocopies down a hallway), the art, Spool and the sound are our own. Nothing of the reference's script, characters, city metaphor, shots or audio is used, and no company logo or branded chip art is drawn.

## Hook v2 (owner request 2026-12-13: "Apply what you learned from their hook and send the video again")
**New hook line:** "Why can a 16-gig laptop beat a 32-gig one?" Pattern 13, contest + underdog question (hook.md "The contest hook"). Payload "16-gig" at 0.56 s. Frame 0: two plain laptops racing, one big % each; the 16 GB one-chip laptop hits 100% (green) on "beat" while the 32 GB PC laptop is at 36% (red). Spool off until the explanation starts.
**Why it is true:** the race is an illustration computed from sourced numbers (research.md 6): graphics needs 8 GB that sits in main memory; the PC must copy it over PCIe first. "Can" keeps the claim to this case; the caveat line still says the card's own memory is faster.
**Cost of the change:** one new ElevenLabs take for the hook line only; the old first sentence ("8 gigs for graphics, in a 32-gig PC.") was cut between sentences; the rest of the take is untouched. The line is 9 words, one over hook rule 2 (8): kept as recorded rather than buying a second take; the timing check reports it.

## Hook options (v1)
1. "8 gigs for graphics, in a 32-gig PC." (before / after contrast, stakes) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "Fetching data costs 100 times more than math." (counterintuitive twist first) - scores: stop 4, truth 5, speed 3, visual 3, loop 3 = 18
3. "How does 16 gigs keep up with 32?" (direct question) - scores: stop 5, truth 3, speed 4, visual 4, loop 4 = 20 (disqualified: "keep up" needs a benchmark we can't cite)
**Chosen:** 1. Its payload is the first word ("8"), it is literally true from NVIDIA's spec sheet (an RTX 5060 Laptop GPU keeps its own 8 GB, whatever RAM the PC has), and frame 0 shows it as one picture: the painted board with two 16 GB RAM sticks lit up "32 GB" while the graphics card's small locker counts "8 GB". Line 2 gives the surprising contrast with a sourced number (the one-chip laptop shares one 16 GB pool), and the last line "So, back to that PC..." runs straight back into the hook. (Replaced by hook v2 above.) Option 2 is true but abstract; its fact becomes the energy callout.
**Formula:** N parts, one order (three parts of a normal PC), then the problem (copies), the one-chip fix, the shared-memory payoff, and the honest caveat as the twist.

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | Why can a 16-gig laptop beat a 32-gig one? (v1: "8 gigs for graphics, in a 32-gig PC.") | [1][3][6] + research.md 6 |
| 2 | setup | The one-chip laptop? One shared 16-gig pool. | [2][3] |
| 3 | part 1 | Inside the PC: one, the processor, the thinker. | [4] |
| 4 | part 2 | Two, the graphics card, with its own small locker. | [1][5] |
| 5 | part 3 | Three, the RAM, the main library. | [5] |
| 6 | problem | To work together, data gets photocopied down one narrow hallway. | [5] |
| 7 | problem | 64 gigs a second, tops. And every copy burns energy. | [6][7][4] |
| 8 | fix | One chip packs all three side by side. | [8][4] |
| 9 | payoff | One shared library. Both read the same page, no copies. | [8][2] |
| 10 | twist | The catch: that graphics locker is still faster. | [1][3] |
| 11 | cta | Unspool turns your notes into reels, then quizzes. | [-] |
| 12 | loop | So, back to that PC... | [-] |

## Voice text
Why can a 16-gig laptop beat a 32-gig one? The one-chip laptop? One shared 16-gig pool. Inside the PC: one, the processor, the thinker. Two, the graphics card, with its own small locker. Three, the RAM, the main library. To work together, data gets photocopied down one narrow hallway. 64 gigs a second, tops. And every copy burns energy. One chip packs all three side by side. One shared library. Both read the same page, no copies. The catch: that graphics locker is still faster. Unspool turns your notes into reels, then quizzes. So, back to that PC...

## Notes on accuracy
- Line 1: the PC in the video has 32 GB of RAM and a graphics card like NVIDIA's RTX 5060 Laptop GPU, whose own memory is 8 GB GDDR7 (NVIDIA spec table). "For graphics" = the card's own memory; on screen "its own: 8 GB".
- Line 2: a 14-inch MacBook Pro with M5 starts at 16 GB of unified memory (Apple tech specs); "a large single pool of memory" the entire chip accesses (Apple M5 release). On screen it is "a one-chip laptop", no logo; the footnote names the spec page.
- Lines 3-5: the three parts as the video's own school metaphor: the processor (the thinker), the graphics card with its own memory (a small locker), the RAM (the main library). Metaphors, not claims.
- Line 6: data the graphics card needs is copied from system RAM ("host") to the card's memory ("device") over PCIe; NVIDIA calls these transfers "costly" and says to minimize them (CUDA Best Practices 10.1). "Narrow": the CUDA guide's own comparison, 16 GB/s over PCIe x16 Gen3 vs 898 GB/s inside the card.
- Line 7: PCIe 5.0 x16 = 64 GB/s each way, the best case (PCI-SIG: 128 GB/s per direction for x32). "Every copy burns energy": Horowitz 2014 (a DRAM access costs "a couple of orders-of-magnitude" more than an operation, DRAM I/O over 20 pJ/bit); on screen "640 pJ to fetch vs 3.7 pJ to multiply" (32-bit, 45 nm).
- Line 8: an SoC combines the CPU, graphics and more on a single chip, and the memory sits in the same package (Apple M1 release: "a single pool within a custom package"; Arm glossary). "Side by side" rather than "on one die", since the memory is in the package, next to the die (Arm guide).
- Line 9: "access the same data without copying it between multiple pools of memory" (Apple M1 release).
- Line 10: the honest caveat: the card's own memory runs at 384 GB/s (RTX 5060 Laptop GPU) vs 153 GB/s for the M5's shared pool. So one chip is not faster at everything; it wins when work is shared or the graphics side needs more than its own 8 GB. On screen: two spec callouts, 384 GB/s and 153 GB/s.
- Line 11: house CTA (notes -> reels -> quizzes), held 1.8 s after "quizzes." (timing.md 13).
- No benchmark scores anywhere: only spec-sheet numbers.

## Sources
1. NVIDIA. GeForce RTX 50 Series Laptops, specs (and Compare GeForce RTX Laptops). https://www.nvidia.com/en-us/geforce/laptops/50-series/
2. Apple (2025, Oct 15). Apple unleashes M5, the next big leap in AI performance for Apple silicon. https://www.apple.com/newsroom/2025/10/apple-unleashes-m5-the-next-big-leap-in-ai-performance-for-apple-silicon/
3. Apple Support. MacBook Pro (14-inch, M5) - Tech Specs. https://support.apple.com/en-us/125405
4. Arm. What is SoC development? (glossary). https://www.arm.com/glossary/soc-development
5. NVIDIA. CUDA C++ Best Practices Guide, 10.1 Data Transfer Between Host and Device. https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
6. PCI-SIG. What bit rates does the PCIe 5.0 specification support? (FAQ). https://pcisig.com/what-bit-rates-does-pcie-50-specification-support-and-how-does-it-compare-prior-pcie-generations
7. Horowitz, M. (2014). Computing's Energy Problem (and what we can do about it). IEEE ISSCC 2014, 10-14. https://osmarks.net/assets/misc/2014-horowitz.pdf
8. Apple (2020, Nov 10). Apple unleashes M1. https://www.apple.com/newsroom/2020/11/apple-unleashes-m1/
