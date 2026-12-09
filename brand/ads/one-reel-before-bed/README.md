# One Reel Before Bed (73.8 s)

An original standalone story in the **format** of a reel the owner sent: a 108 s first-person love story (about 100K likes).
Only its structure is borrowed:
- a shock hook with a 7-day countdown in the first line;
- a mystery (her phone lights up at 2 a.m.: who is she texting?);
- a twist that flips who was taking care of whom;
- a repeated motif line that pays off at the end;
- a bittersweet ending.

The look of its captions is copied too: one or two big white words at a time. None of its words, characters, art, audio or story
beats are used, and its file was never opened. The script is the parent session's final script, read exactly.

Written to brand/ads/HOOKS.md and **rule 0** of brand/ads/README.md:
- **Hook (first line):** "My girlfriend moves to the other side of the world in seven days, and I only found out tonight." The
  "7 DAYS" title card pops in on "seven".
- **Unspool is inside the story, as the twist.** The 2 a.m. glow was Mia taking a picture of his notes every night, and Unspool
  turned them into reels and quizzes, for him. The narrator says it as part of the plot, with "unspool.cc" and
  "take a picture → reels + quizzes" on screen for 4.8 s (31.18–35.98 s). The story then carries on to the airport and the ending.
- **The motif pays off:** "One reel before bed, okay?" (said twice by Mia), then at 2 a.m. his phone lights up with a NEW REEL
  from her, every night. The ending mirrors the hook: the final comes back with an A, and her reply is "Told you."

Cast, new outfits of our low-poly 3D cast (the rounded `blocky()` people from the-group-project, three.js):
- ME: green hoodie with a kangaroo pocket (flashcards sticking out), short dark hair.
- MIA: pink sweater, long dark hair, a yellow hair clip, a cream scarf at the airport, a pink phone and suitcase.
- Three extras in the cafeteria and the airport.

New faces were added for this ad: sus, soft (closed-eye smile), tearsmile, sad and wide. No Roblox assets, no real person's
likeness, and no AI image or video generation: every frame is our own three.js scene.

## Script (two voices, one take each)

> **ME:** My girlfriend moves to the other side of the world in seven days, and I only found out tonight. Last month I was failing
> chemistry. Like, actually failing. So Mia did everything. She quizzed me at lunch. She hid flashcards in my hoodie pocket. She
> drew the periodic table on my pizza box. And every night at two a.m., her phone lit up her whole room.
> **MIA:** Go to sleep.
> **ME:** Part of me wondered who she was texting. Then tonight, her phone lit up on my desk. No texts. Just my notes. Hundreds of
> pictures of my notes. Every night, she'd been taking a picture of my notes, and Unspool turned them into reels and quizzes. For
> me. Why didn't you tell me you were leaving?
> **MIA:** Because you'd stop studying and just look at me like that. Don't be sad for seven days. Just pass. One reel before bed, okay?
> **ME:** So for seven days, I studied. She bossed me around. I got every quiz right. At the airport, she squeezed my hand.
> **MIA:** One reel before bed, okay?
> **ME:** Only if you make them.
> **MIA:** I will.
> **ME:** That night, at two a.m., my phone lit up. A new reel. Every night, a new one. She kept her promise. The chemistry final
> came back. An A. I sent her a picture. She sent back two words.
> **MIA:** Told you.

The lines, in order with their speaker, are in `script.json`; `gen-take.py` and `build-vo.py` read them from there.

On screen only, not spoken:
- the title cards "7 DAYS" and "6 DAYS" → "1 DAY";
- the tags LAST MONTH, 2:00 AM, TONIGHT, EVERY NIGHT · 2:00 AM and "▲ MY NOTES";
- her texts, the gallery, the notifications and the papers;
- the end card "unspool.cc · turn your notes into reels · your first reel is free".

## Shot list (cozy night palette, snow at every window)

| t (s) | shot | voice (start) |
|---|---|---|
| 0.00 | his room at night: him on his bed staring at his phone, snow at the window; "7 DAYS" pops in on "seven" | (0.10) My girlfriend moves… |
| 3.47 | close on his face in the phone's glow, tears; "7 DAYS" stays | (3.53) …and I only found out tonight. |
| 5.40 | LAST MONTH: top-down on CHEMISTRY · UNIT 3 TEST, the red F (41/100, "see me") stamps in on "failing" | (5.46) Last month I was failing chemistry. |
| 7.61 | him at his desk, head down, crying | (7.67) Like, actually failing. |
| 9.43 | cafeteria, a snowy day: Mia across the table holds up a flashcard "NaCl: ionic or covalent?"; "MIA 💗" tag on "Mia" | (9.49) So Mia did everything. She quizzed me at lunch. |
| 12.33 | he pulls a card from his hoodie pocket: "from Mia ♥ · ionic = metal gives e⁻" | (12.40) She hid flashcards in my hoodie pocket. |
| 14.26 | the two of them on the floor of his room, a pizza box whose lid has the periodic table in marker (real symbols, rows 1–4), Mia pointing | (14.32) She drew the periodic table on my pizza box. |
| 16.69 | 2:00 AM: her room, dark, Mia in bed with a phone held over her face | (16.75) And every night at two a.m.… |
| 18.37 | the glow ramps up on "lit" and lights her whole room | (18.43) …her phone lit up her whole room. |
| 20.30 | his phone: him "you up?" (2:01 AM), her "go to sleep." in pink | Mia: (20.36) Go to sleep. |
| 21.66 | 2:00 AM: him lying awake, suspicious, "?" | (21.72) Part of me wondered who she was texting. |
| 23.80 | TONIGHT: her pink phone lights up on his desk | (23.86) Then tonight, her phone lit up on my desk. |
| 26.19 | her phone in his hand: "Messages · no new messages", then Recents, "312 photos · all 2:00 AM", the grid of his notes scrolling faster on "Hundreds" | (26.25) No texts. Just my notes. Hundreds of pictures of my notes. |
| 30.25 | EVERY NIGHT · 2:00 AM: Mia on her bed, his notes page in front of her ("▲ MY NOTES"), her phone over it (the glow) | (30.31) Every night… |
| 31.18 | her phone: viewfinder "Take a picture" over his Ionic bonds page, shutter and flash on "picture" (31.65) | (31.24) …she'd been taking a picture of my notes… |
| 32.75 | "unspool.cc · Photo · 1 page · his chem notes 💗 · Turning your photo into reels + quizzes…", then the reel IONIC BONDS on "reels" | (32.81) …and Unspool turned them into reels… |
| 34.32 | QUIZ · 1 of 5: "What does sodium do in NaCl?" → **Gives an electron ✓** | (34.38) …and quizzes. For me. |
| 35.98 | the confrontation in his room, her phone in his hand | (36.04) Why didn't you tell me you were leaving? |
| 38.03 | close on Mia, soft smile | Mia: (38.09) Because you'd stop studying and just look at me like that. |
| 41.27 | the two of them; she points at him | Mia: (41.33) Don't be sad for seven days. Just pass. |
| 44.47 | close on Mia, smiling with tears | Mia: (44.53) One reel before bed, okay? |
| 46.48 | 6 DAYS → 4 DAYS: him studying at his desk, determined | (46.54) So for seven days, I studied. |
| 48.73 | 3 DAYS → 2 DAYS: Mia beside the desk, hand on hip, pointing | (48.79) She bossed me around. |
| 49.91 | 1 DAY: his phone, QUIZ · 5 of 5 · 5/5 ✓, "Why do metals conduct electricity?" → Delocalized electrons ✓ | (49.97) I got every quiz right. |
| 51.69 | the airport at night: the two of them from behind under the departures board (SYDNEY · BOARDING), her pink suitcase | (51.75) At the airport… |
| 52.69 | from the front: holding hands; the hands squeeze | (52.75) …she squeezed my hand. |
| 54.09 | over his shoulder, on Mia (scarf, tears, smile) | Mia: (54.15) One reel before bed, okay? |
| 56.01 | on him, smiling with tears | (56.07) Only if you make them. |
| 57.37 | wide: she walks toward the gate, turns and waves | Mia: (57.43) I will. |
| 58.41 | 2:00 AM: his room; the phone on the nightstand lights up on "lit" with a NEW REEL notification | (58.48) That night, at two a.m., my phone lit up. |
| 60.74 | his phone: lock screen 2:00, "Unspool · NEW REEL 💗 · Covalent bonds · from Mia", then Tue (Metallic bonds) and Wed (The mole) stack in | (60.81) A new reel. Every night, a new one. |
| 63.06 | him in bed, smiling in the phone's glow, snow at the window | (63.12) She kept her promise. |
| 64.31 | top-down on CHEMISTRY FINAL: the red A (94/100, "amazing work!") stamps in on "A" | (64.37) The chemistry final came back. An A. |
| 66.49 | his phone: the viewfinder over the final, shutter on "picture", the photo in their chat | (66.55) I sent her a picture. |
| 67.64 | the chat: his photo, "typing…", then her pink bubble **Told you.** | (67.70) She sent back two words. Mia: (69.65) Told you. |
| 71.59 | end card: unspool.cc · turn your notes into reels · your first reel is free (2.2 s) | (none) |

Captions copy the reference's style:
- One or two words at a time (two only when both are short and run together), big white bold Archivo with a thick black
  outline, centred in the lower middle (top 800 px).
- Timed from the takes' own word times.
- Mia's words are soft pink (#ffb8d0), "Unspool" is lime and "Told you" is bigger.
- While a phone fills the frame, and in the hand-holding shot, the captions drop to 1012 px so they don't cover it.
- "two a.m." shows as "2 a.m.".

## Voices, music, facts

- **Voices:** ElevenLabs eleven_v4, two takes, each read once by `gen-take.py`, which refuses to make a take twice. Neither voice
  impersonates a real person; both are library voices.
  - ME: "Toby - Young & Friendly, Storytelling" (`9rsicjjKdYCqJToSadMQ`). All 13 of his lines in order as one text
    (`voice-take-me.mp3`, 977 characters, 187 words, 65.2 s as read; word times in `words-take-me.json`).
  - MIA: "Jessica - Playful, Bright, Warm" (`cgSgspJ2msm6clMCkdW9`). All 5 of her lines in order as one text
    (`voice-take-mia.mp3`, 187 characters, 36 words, 13.7 s as read; word times in `words-take-mia.json`).
  - **ElevenLabs characters spent: 977 + 187 = 1,164.** The two speech-to-text checks (scribe_v1, of vo.wav and of the final mp4)
    are billed by audio time, not characters.
  - `build-vo.py` keeps every sentence as read (rule 6). It cuts only inside silence (−33 dB, 10 ms fades) to shorten pauses
    between sentences: to 0.26 s for ME and 0.30 s for MIA, with a longer beat before the turns ("Then tonight", "So for", "At the",
    "That night", "The chemistry"…). It speeds the takes up with rubberband, pitch kept: ME 1.12x, MIA 1.05x (the cap is 1.15x).
    It then opens ME's take in the silence after each line Mia answers and lays her five lines (cut in the silence between her
    lines) into the gaps.
  - The voice ends at 70.36 s. `build-vo.py` writes `vo.wav` and `web/tl.js`; the page and `mix.py` time every cut, caption and
    sound from those.
- **Music and sound:** `mix.py`, all synthesised here; no outside audio and no trend sound.
  - Bed: a soft, sad solo piano in C major, I–V–vi–IV (C–G–Am–F) at 70 BPM, with two detuned strings per note, inharmonic partials
    and a short room reverb. It plays bass, a slow arpeggio and a simple melody in the warm parts (hook, twist, the seven days,
    ending). It thins to a few notes over a low pad for the mystery, the confrontation and the airport. It lands on a rolled
    C chord with a soft pad swell under "Told you".
  - Phones: a buzz and a glow shimmer each time a phone lights up (her room at 2 a.m., her phone on his desk, his phone at
    2 a.m.), a message pop for "go to sleep", and a quiet clock while he lies awake.
  - Snap beat: the shutter on "picture", the quiz tap and a "correct" chime. Nothing sits under "Unspool".
  - Other cues: a soft low hit on "7 DAYS", a paper thud on the F, a tick per day on the counter, a "correct" chime on every quiz
    right, and a gentle airport ambience (murmur, air hum, a distant two-tone PA chime). Then a notification chime for each NEW
    REEL, a bright ding on the A, the photo's shutter and send whoosh, and a chime on the end card.
  - The bed's level is set from the voices': its RMS sits 8 dB under them before ducking, and it ducks under the voices. Measured
    on the stems: the music is 12–17 dB under the voices while they speak and about 10 dB under voice level in the pauses.
  - Loudness as in the-group-project/mix.py: measure, gain to −14 LUFS, then a 4x-oversampled limiter at −3.3 dBFS.
- **Facts:** the chemistry is checked against the app's Chemical Bonding topic (`src/lib/topics/science.ts`):
  - Ionic bonds are metal + nonmetal with electron transfer (NaCl): "Sodium transfers an electron to chlorine". So the reel
    "IONIC BONDS: Sodium gives one electron to chlorine. Na⁺ and Cl⁻ attract." and the quiz "What does sodium do in NaCl?" →
    "Gives an electron ✓".
  - Covalent bonds share electron pairs (H₂O): his notes and the second reel.
  - "Why do metals conduct electricity?" → "Delocalized electrons": the topic's own quiz question.
  - The test papers' questions (bond in NaCl: ionic; moles in 36 g H₂O: 2; most electronegative: F) come from the Chemical Bonding,
    Moles and Periodic Trends topics.
  - The pizza-box periodic table uses the real symbols of rows 1–4.
  - The new-reel titles (Covalent bonds, Metallic bonds, The mole) are topics the app has.
  - Product claims, all true of the app: take a picture of your notes and Unspool turns them into reels and quizzes; the end
    card says "your first reel is free".
- **Rule 4 (when Unspool appears, show the snap-a-page beat):** done, on Mia's phone. Viewfinder over his notes page →
  shutter/flash → "Turning your photo into reels + quizzes…" → the reel IONIC BONDS → a quiz card answered right.
- **Teen audience:** wholesome. Studying, flashcards, a goodbye at the airport. Hand-holding only (no hug, no kissing), nothing
  sexual or violent.
- **AI label:** a realistic AI voiceover (ElevenLabs) and AI-built 3D animation, so ai_generated is true (see `ads-entry.json`).

## Build

```
D=brand/ads/one-reel-before-bed
brand/ads/tools/.venv/bin/python $D/gen-take.py me     # done once; refuses to run again
brand/ads/tools/.venv/bin/python $D/gen-take.py mia    # done once; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py        # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py             # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl        # frames/ (2,214 frames)
bash brand/ads/tools/encode.sh $D one-reel-before-bed  # brand/social/unspool-ad-one-reel-before-bed.mp4 + the full-frame copy
```

## Checks

Run on the final file `brand/social/unspool-ad-one-reel-before-bed.mp4`:
- **File:** 73.79 s, 720x1280, 30 fps (2,214 frames rendered), H.264 + AAC, 11.6 MB. The full-frame copy is
  `brand/social/full-frame/unspool-ad-one-reel-before-bed.mp4`.
- **Loudness:** −14.1 LUFS integrated, true peak −3.1 dBFS, LRA 3.1 LU, measured with ffmpeg ebur128 on the encoded mp4
  (target −14, peak under −1).
- **Frames looked at:**
  - Every shot was checked in preview renders while building. In the final frames, one every 1.5 s from 0 to 73.5 s, plus
    35.2 s (the quiz), 60.6 s (the 2 a.m. light-up) and 70.0 s ("Told you.").
  - Fixed while building:
    - the close-up of his face and the 7 DAYS card were framed too tight;
    - his arm intruded into the F-test shot;
    - the lunch flashcard covered Mia's face;
    - the phone close-ups sat so low that captions covered them, so they were raised and the captions dropped below them;
    - Mia's back was to the camera in the two-shots;
    - a hand-holding close-up from behind didn't read, so it is now a front shot;
    - the "kept her promise" shot didn't read, so he now sits up smiling in the glow;
    - the paper shots clipped at the edge;
    - the notification text was clipped.
  - Nothing is clipped or overlapping in the final frames. "unspool.cc" and "take a picture → reels + quizzes" are readable from
    31.18 to 35.98 s (4.8 s), clear of the phone.
- **Transcript of the final audio** (ElevenLabs speech-to-text, scribe_v1): "[continuous background piano music] My girlfriend
  moves to the other side of the world in seven days, and I only found out tonight. Last month, I was failing chemistry, like
  actually failing. So Mia did everything. She quizzed me at lunch, she hid flashcards in my hoodie pocket, she drew the periodic
  table on my pizza box. And every night at 2:00 a.m., her phone lit up her whole room. Go to sleep. Part of me wondered who she
  was texting. Then tonight, her phone lit up on my desk. No texts, just my notes. Hundreds of pictures of my notes. Every night,
  she'd been taking a picture of my notes, and Unspool turned them into reels and quizzes for me. Why didn't you tell me you were
  leaving? Because you'd stop studying and just look at me like that. Don't be sad for seven days. Just pass. One reel before bed,
  okay? So for seven days, I studied. She bossed me around. I got every quiz right. At the airport, she squeezed my hand. One reel
  before bed, okay? Only if you make them. I will. That night at 2:00 a.m., my phone lit up. A new reel. Every night, a new one.
  She kept her promise. The chemistry final came back, an A. I sent her a picture. She sent back two words. Told you.
  [notification chime]"
  - It contains "Unspool", "picture of my notes" and "reels and quizzes" (rule 0, `says_snap_line: true`).
  - "Unspool" was heard correctly on the first mix, so no sound effect needed lowering.
  - Every word of the script is there, in order. The only differences are punctuation and "2:00 a.m." for "two a.m.".
