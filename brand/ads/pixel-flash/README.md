# pixel-flash: "Pause It On The GREEN Flash!"

The green-flash timing challenge drawn as 2D pixel art (owner 2026-12-18: "do that for reels too with pixel 2d"). A 144 x 151
pixel scene drawn at 5x (a classroom, our invented student Theo capping a marker, a chalkboard on Biology: mitosis in our own
3x5 chalk font), the same build-up plan as green-flash, and for the two green frames (on "Unspool") the whole screen flashes to
a bright reward scene (sunburst, Theo cheering with the capped marker, an A+ quiz, an Unspool phone, confetti). Its own single
ElevenLabs take (Teke). Build steps as ../green-cap/README.md, but render without --gl (a 2D page):
`rm -rf frames && mkdir frames && node ../tools/render-fresh.mjs . 8`, then `bash ../tools/encode.sh . pixel-flash`.
