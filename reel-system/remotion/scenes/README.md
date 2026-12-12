# Scene types (what shots.json can ask the renderer for)

Every shot has a `type`, `props` and `beats`. A beat is a visual change tied to a word (`word_index`); its `action` tells the scene what changes. Beats without an action still count as visual changes only if the scene reacts to them (see "default" notes), so always give an action. Add `"punch": true` to any beat for a punch-in zoom on that word.

Shot-level fields: `camera` (how the shot enters: `punch`, `slide-left`, `slide-right`, `slide-up`, `zoom-out`, `none`), `sfx` (on the shot change: `whoosh`, `pop`, `click`), `source` (short footnote tag, e.g. `"Ebbinghaus, 1885"`), `key` (true for key lines: the music ducks further), `line` (the spoken line, for humans).

Color names: `text`, `muted`, `dim`, `accent` (electric blue), `gold`, `loss` (soft red).

Icons (for `icon` props and `caption_icons`): brain, book, clock, calendar, check, cross, bolt, chart, quiz, phone, repeat, person, flask, star, eye, pen, hourglass, sparkle, target.

## stat
Big number in a dial ring whose arc fills with the value.
- props: `value`, `from` (0), `decimals` (0), `prefix`, `suffix` ("%"), `color` (gold), `ringColor`, `fraction` (0..1, default value/100 when suffix is %), `label` (small caps under the number), `icon`, `fontSize` (200), `leaders` [{`text`, `sub`, `angle` deg (0 = right, 90 = down)}]
- actions: `count` (start the count-up; default: shot start; the number is dimmed until then), `color:<name>` (re-tint number and ring), `leader:<k>` (draw leader k), `label` (show the label; default: count start + 14 frames)

## curve
Line chart drawn left to right (forgetting curves, growth...).
- props: `points` [{`t`, `y`, `label`, `sub`, `color`}], `ticks` [{`t`, `label`}], `xScale` ("log" | "linear"), `yMax` (100), `yLabel`, `color` (accent), `compare` {`points`, `label`, `color`} (dashed second series), `drawFrames` (28)
- actions: `draw` (start drawing; default: shot start), `mark:<i>` (dot + leader label on point i; label defaults to "y%"), `zone:<i>` (shade from the start to point i in red), `compare` (draw the comparison series + legend; only with real data points), `stamp` (gold stamp badge from props `stamp`, `stampSub`, `stampX`, `stampY`), `trace` (gold sweep along the line)

## bars
2 to 3 vertical bars with count-up values.
- props: `bars` [{`label`, `value`, `color`, `icon`, `sub`}], `max` (100), `unit` ("%"), `decimals`, `title`
- props also: `titleSize`, `titleColor`
- actions: `title` (show the title; default shot start), `bar:<i>` (grow bar i). Bars without their own `bar:` beat are shown from the shot start; with no bar actions at all, bar 0 grows at shot start and bar i on beat i-1. Unrevealed bars show as dashed empty slots. `win:<i>` (glow + check on bar i), `dim:<i>`

## syllables
Grid of flash cards (nonsense syllables or any short tokens).
- props: `items` (12 short strings), `cols` (3), `label` (leader text), `sub`, `timerLabel`
- actions: `learn` (cards flip in, staggered; default shot start), `fade:<pct>` (that % of cards fade red and blur: forgetting), `timer` (stopwatch badge + label), `label`

## portrait
Generic stylised silhouette in an oval frame (shapes only, never a likeness), year badge, leader labels.
- props: `name`, `year`, `yearSuffix` ("s" -> "1880s"), `from` (1800), `beard` (true), `leaders` [{`text`, `sub`}] (up to 3)
- actions: `year` (count the year up into a gold badge), `leader:<k>`, `name`

## timeline
Two calendar rows: the same sessions crammed vs spaced.
- props: `days` (labels), `cram` {`label`, `day`, `sessions`, `color`}, `spaced` {`label`, `days` [indices], `color`}, `winLabel`
- actions: `cram` (default shot start), `space`, `win` (glow the spaced row + winLabel)

## kinetic
Big kinetic type, one line per beat.
- props: `lines` [{`text`, `color`, `size` (120), `icon`}] (keep each line under ~12 characters at size 120)
- actions: `line:<k>` (show line k). Without line actions, line 0 shows at shot start and line k on beat k-1. `strike:<k>` (red strike-through)

## split
Two panels: this vs that.
- props: `left` / `right` {`icon`, `title`, `sub`, `value`, `unit`, `color`, `verdict` ("cross" | "check")}, `vs`
- actions: `left` (default shot start), `right` (default first beat), `verdict` (cross / check badges; the cross side dims)

## phone (and cta)
Phone mockup with one quiz card; `cta` is the same scene used for the end line.
- props: `app`, `cardTitle`, `question`, `options` [], `correct` (index), `url`
- actions: `card` (slide the card in; default shot start + 6 frames), `select:<i>` (tap option i), `url` (show the url under the phone)
