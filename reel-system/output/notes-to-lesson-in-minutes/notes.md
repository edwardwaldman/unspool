# Beat sheet: reference (720x720, 23.12 s, 30 fps) -> notes-to-lesson-in-minutes (1080x1920)

Method: every frame of the reference extracted at 30 fps (f30/), per-frame mean luma difference to find cuts and
whips (diff > 18), then strips of 12 frames around each cut (cuts_0..2.png) and 10 fps tiles (tile_0..5.png) to read
each camera move. Scene-detect cut list: 0.17-0.23, 2.40-2.70 (whip), 2.93, 4.10-4.27 (whip), 6.53-6.67 (whip),
6.93-7.33 (slide-in), 8.07-8.17, 10.73-10.87, 11.47-11.50, 12.43-12.63 (whip), 13.30 (hard cut), 14.43-14.60 (zoom +
sparks), 15.37-15.45, 16.57-16.77 (whip + flash), 18.63-18.77 (tilt), 20.90-21.07 (sheet up), 22.60 (pop-up).

Note: the owner's outline put the counter at 6.5-10.7 and the textbook at 10.7-11.5. Frame by frame the reference
actually has the counter at 4.10-6.53, the textbook at 6.93-8.07, the upload + clock at 8.07-10.73, the lesson slides
at 10.73-13.30, the whiteboard at 13.30-14.43, the discussion at 14.43-16.57, the quiz at 16.77-20.90 and the comments
at 20.90-23.12. The cut TIMES in the brief are right; their content labels were shifted. Ours follows the frames.

Only the structure below is matched. Nothing is traced: our UI is Unspool's own (forest #0f1d18, lime #d3f05a, sage,
coral, Inter), our characters are Maya (brand/ads/shared) and the Unspool spool logo, our papers are written here.

| # | Ref time (s) | Ref camera move / transition in -> out | What the reference shows | What OURS shows (same time) |
|---|---|---|---|---|
| 0 | 0.00-0.17 | burst on black, rays + sparks, slight push-in; out: shockwave ring as a white card rises under it | brand burst | Unspool spool logo bursting with lime rays and particles |
| 1 | 0.17-2.40 | card rises in 3D (tilted ~35 deg -> flat), burst shrinks into it leaving sparks; slow push-in; avatars pop with overshoot ~1.3; graph draws ~1.9-2.4 | lesson UI with formula + 4 characters | Unspool web app: a reel playing (dark grid panel, equation header writing, Maya + Spool logo avatars pop in, graph starts) |
| 2 | 2.40-2.93 | whip: card tilts back and flies up with motion blur; parallax reveal of a dark desk with papers, calculator, red pen; settles at 3/4 tilt | papers on a desk | our dark desk: test papers, a calculator, red pen; camera settles on our test |
| 3 | 2.93-4.10 | motion-blur cut to a top-down close-up, slight roll; red pen sweeps in, X marks, score rolls 100 -> 41, circle drawn | failed exam | our own Biology test ("Unit 4: Cell energy"), red pen X marks, score rolls 100 -> 38, red circle |
| 4 | 4.10-6.53 | whip-tilt UP (blur 4.10-4.27) to a dark header above the paper (paper slides down); page darkens 4.6; big number slams in 4.67, digits roll with motion blur to the total 4.7-5.7, sparkles; ring flash 5.7-5.9; number shrinks back 6.0-6.5 | a star counter | dark "Insights" header for our Locker Slam reel; 0 -> 61,653 views (real, Ayrshare 2026-12-13), sparkles, ring flash, shrinks into the header |
| 5 | 6.53-6.93 | whip DOWN (blur) back onto the paper, header off the top | exam | our test again |
| 6 | 6.93-8.07 | a page slides up from the bottom over the paper, 3D tilt flattening (6.93-7.33); highlighter sweeps a definition 7.5-8.0 | textbook chapter | our notes page / textbook page "4.2 How cells make energy", lime highlighter sweeps the key line |
| 7 | 8.07-10.73 | page shrinks and flies into the app (8.07-8.2) among floating 3D cards; cursor to send, click ~9.0 with ripple; 9.3 clock + outline list builds line by line to 10.4; 10.5-10.73 list items peel into a 3D arc | upload -> outline + clock | snap: viewfinder corners + shutter flash on the page, photo flies into the Unspool composer as a chip, cursor clicks "Make reels"; "Unspooling" + spinning clock; reel list builds; cards peel into a 3D arc |
| 8 | 10.73-11.47 | arc of sheets (3D) -> push into the first slide, content builds | slides | arc of our reel cards -> push into reel 1 |
| 9 | 11.47-12.43 | flash cut, push-in; 12.0 slides down to the presenter bubble | slide + teacher | reel 1 playing in the player: Maya, captions word by word; camera slides to the caption |
| 10 | 12.43-13.30 | zoom-whip (blur) into a dimmed close-up; title and bullets highlight one by one with a cursor | bullets | zoom-whip into the reel's equation header; terms box one by one in lime |
| 11 | 13.30-14.43 | hard cut to a white board, pen writes, graph points plot, slow push | whiteboard | the reel's graph panel: axes, points plot and the curve draws itself |
| 12 | 14.43-15.37 | zoom-in with spark particles; avatar row; a card pops (14.67) with typing text; cursor clicks a button 15.27 | discussion card | "Know someone studying this?" nudge pops, cursor taps "Share" |
| 13 | 15.37-16.57 | card drops away; a panel slides in, text types | Q&A chat | the "Share this reel" sheet: Copy link -> "Copied link", Messages, WhatsApp, Email |
| 14 | 16.57-16.77 | whip/zoom out with a white flash | - | whip out with a flash |
| 15 | 16.77-18.63 | wide app view, push-in; a quiz card appears ~17.3; cursor; click 18.0; zoom in | quiz intro | the player dims, the "Quick check" card slides in; cursor taps answer B on "Tap" |
| 16 | 18.63-19.00 | tilt as options are ticked | answering | "Correct" verdict, sage ring, confetti |
| 17 | 19.00-20.90 | submit -> report, green ticks one by one, analysis types | quiz report | the "+1 brain" explanation types (the app's real reveal), then the "Up next" card |
| 18 | 20.90-22.60 | comments sheet slides up from the bottom while the view zooms out; 22.4 a new comment + heart pop | comments | comments sheet: our pinned "try it free at unspool.cc" + 3 real comments from Locker Slam (anonymised, no photos); heart pops |
| 19 | 22.60-23.12 | notification drops in at the top -> link card | DM + link | end card: Unspool logo + "unspool.cc" drops in |
