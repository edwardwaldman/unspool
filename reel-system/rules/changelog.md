# Rules changelog

Every change to a rules file or the style file goes here, newest first, with the feedback that caused it. The point is that a fix made for one video sticks for every video after it.

Format: `## YYYY-MM-DD - <file(s)>` then what changed and why (quote the feedback).

## 2026-12-12 - visuals.md, qa.md
- From the QA of the first test video ("why you forget most of what you study"), rounds 1-3:
  - visuals.md: leader labels must stay inside the side margins, and the leader line must not cross the label. Round 1 had "1 DAY LATER" cut off at the left edge and "THE ONLY SUBJECT" at the right.
  - visuals.md: a decade badge must not count up. Round 2 showed "1872s" while the voice said "1880s".
  - qa.md: "up to 3 rounds" now means up to 3 fix re-renders after the first render (4 renders at most), matching the spec "fix and re-render up to 3 times".

## 2026-12-12 - all files
- Initial rules: hook.md, script.md, timing.md, visuals.md, sound.md, qa.md, style-default.json.
- hook.md: "lands inside 1.2 seconds" is defined as: voice starts by 0.2 s and the first line's payload word starts by 1.2 s (an 8-word line can't be spoken whole in 1.2 s at 2.7 words/s).
