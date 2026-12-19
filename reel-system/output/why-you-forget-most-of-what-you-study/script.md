# Why you forget most of what you study

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY).

## Hook options
1. "A day later, two-thirds is gone." (shocking stat) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "You've been studying the wrong way." (you've been doing X wrong) - scores: stop 4, truth 5, speed 4, visual 3, loop 3 = 19
3. "Why does last night's studying vanish by lunch?" (direct question) - scores: stop 4, truth 4, speed 3, visual 3, loop 3 = 17

**Chosen:** 1. It's a hard number straight from Ebbinghaus's table (66.3% forgotten at 24 hours, "about one third was always remembered"), the payload word "two-thirds" lands about 0.8 s in, it's one picture on frame 0 (a dial filling to 66%), and the last line "Skip that, and a day later..." runs straight back into it. Option 2 is true but vague; option 3 overstates "vanish" and its payload comes late.

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | A day later, two-thirds is gone. | [1] |
| 2 | setup | Ebbinghaus measured it on himself in the 1880s. | [1][2] |
| 3 | beat | He memorized nonsense syllables, then timed relearning them. | [1] |
| 4 | beat | The steepest drop? The very first hour. | [1] |
| 5 | beat | In 2015, a replication found the same curve. | [2] |
| 6 | beat | The fix isn't more hours. It's spacing. | [3] |
| 7 | beat | Across 254 studies, spaced study beat cramming. | [3] |
| 8 | beat | Then stop rereading. Test yourself instead. | [4] |
| 9 | beat | A week later, testers recalled 61%. Rereaders, 40%. | [4] |
| 10 | beat | Rereaders had read it four times as often. | [4] |
| 11 | twist | The twist? They felt more confident. | [4] |
| 12 | cta | Unspool turns your notes into quick quizzes. | [-] |
| 13 | loop | Skip that, and a day later... | [-] |

## Voice text
A day later, two-thirds is gone. Ebbinghaus measured it on himself in the 1880s. He memorized nonsense syllables, then timed relearning them. The steepest drop? The very first hour. In 2015, a replication found the same curve. The fix isn't more hours. It's spacing. Across 254 studies, spaced study beat cramming. Then stop rereading. Test yourself instead. A week later, testers recalled 61%. Rereaders, 40%. Rereaders had read it four times as often. The twist? They felt more confident. Unspool turns your notes into quick quizzes. Skip that, and a day later...

## Notes on accuracy
- Line 1: Ebbinghaus measured savings in relearning time; at 24 hours 66.3% of the original effort had to be spent again. The on-screen tag reads "Ebbinghaus, 1885 · relearning savings".
- Line 7: 271 spaced-vs-massed comparisons from 254 studies; spaced 47.3% vs massed 36.7% recall, same study time.
- Line 9: recall of a prose passage one week later (Roediger & Karpicke 2006, Exp. 2).
- Line 10: 14.2 vs 3.4 readings of the passage (4.2x).
- Line 11: predicted recall 4.8 (rereaders) vs 4.0 (testers) on a 1-7 scale.

## Sources
1. Ebbinghaus, H. (1885). Memory: A Contribution to Experimental Psychology, ch. 7 (trans. Ruger & Bussenius, 1913). https://psychclassics.yorku.ca/Ebbinghaus/memory7.htm
2. Murre, J. M. J., & Dros, J. (2015). Replication and Analysis of Ebbinghaus' Forgetting Curve. PLoS ONE 10(7): e0120644. https://doi.org/10.1371/journal.pone.0120644
3. Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks. Psychological Bulletin 132(3), 354-380. https://doi.org/10.1037/0033-2909.132.3.354
4. Roediger, H. L., III, & Karpicke, J. D. (2006). Test-enhanced learning. Psychological Science 17(3), 249-255. https://doi.org/10.1111/j.1467-9280.2006.01693.x
