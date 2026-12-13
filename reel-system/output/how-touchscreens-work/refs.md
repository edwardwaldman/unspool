# References: how touchscreens work

Owner rule (2026-12-13): every element on screen has a reference image recorded here (element -> image URL, licence). Everything in the frames is drawn and animated in code from these references ("extremely realistic, animated, no photos in frames"). No photo, no traced shape and nothing from the owner's reference reel is used; that reel only set the quality bar, the shot types and the pacing and is not in the repo. Licences accepted: CC0, CC BY, public domain (each one read on its Commons file page on 2026-12-13). No real logo, no real person's face, no real brand's UI appears: the phone, its home screen and the glove are generic.

### Search log

- The pipeline refs stage (Commons api.php + Openverse) ran first; both answered HTTP 429 for most requests this session, and the few images it got (generic "smartphone" hits: a press conference, a driver) were off-topic and deleted.
- The file pages below were then found by web search and read directly (licence, author, description). User-Agent for the automated requests: `reel-system/1.0 (reference image research)`.
- BY-SA files were skipped (owner rule: CC0, CC BY or PD only), which ruled out the Commons touchscreen schematic (TouchScreen projective capacitive.svg, CC BY-SA 3.0) and most microscope shots.
- Two technical elements (the layer stack and the ITO diamond grid) have no free photo or diagram under an accepted licence; they are drawn from the manufacturer documents listed in research.md, read only, with nothing copied (the same rule the one-chip reel used for GDDR7).

## Smartphone (generic, lying flat)

### Images

- [Glass-smartphone-table-2.jpg](https://commons.wikimedia.org/wiki/File:Glass-smartphone-table-2.jpg) - CC0 - MartinThoma - reference (main): a glass-front phone lying flat, edge highlight, rounded corners
- [Smartphone Use.jpg](https://commons.wikimedia.org/wiki/File:Smartphone_Use.jpg) - CC0 - Océanos y dados (Flickr, via Pixabay) - reference: thin bezel, proportions in the hand

### Draw it like this

A generic black slab phone (no maker, no logo, no camera bump shown from the front), rounded corners about 13% of the width, a thin black bezel, a punch-hole camera, a soft rim light along one long edge and a contact shadow on the dark floor. Seen from above at about 50 degrees for the wide shots.

## Phone home screen UI (generic)

### Images

- [Smartphone display screen.jpg](https://commons.wikimedia.org/wiki/File:Smartphone_display_screen.jpg) - CC0 - Skitterphoto (Pixabay) - reference: clock at the top, icon grid
- [Social media Icons On The Home Screen of an Android Phone.jpg](https://commons.wikimedia.org/wiki/File:Social_media_Icons_On_The_Home_Screen_of_an_Android_Phone.jpg) - CC BY 2.0 - Mike MacKenzie (mikemacmarketing) - reference: icon spacing and dock; its app logos are NOT drawn

### Draw it like this

Our own generic layout: a large clock (10:08) and date, a 4 x 5 grid of plain rounded-square tiles in flat colours with no glyphs, a dock of four tiles, a dark gradient wallpaper. No real app icon, no iOS or Android look-alike elements.

## Touchscreen layer stack (cover glass, sensor, display)

### Images

- [Microchip TB3064, Figures 1-2 (example sensor front and cross-section)](https://ww1.microchip.com/downloads/en/DeviceDoc/93064A.pdf) - manufacturer document, read only (not a free image) - reference: two electrode layers, insulated, under the cover lens
- [Barrett and Omote, "Projected-Capacitive Touch Technology", Fig. 4](http://large.stanford.edu/courses/2012/ph250/lee2/docs/art6.pdf) - article, read only - reference: touch surface over two thin-film conductor layers and a separator

### Draw it like this

Exploded view on "glass": cover glass lifts highest (clear, cyan rim, light sweep), the sensor grid layer floats between it and the display, the display stays in the phone body. Layers stay parallel; the gap grows with the lift so the order reads top to bottom: glass, grid, pixels.

## ITO diamond electrode grid

### Images

- [Microchip TB3064, Figure 3 (diamond electrode pattern alignment)](https://ww1.microchip.com/downloads/en/DeviceDoc/93064A.pdf) - manufacturer document, read only - reference: diamonds joined by narrow necks, rows and columns interleaved
- [Barrett and Omote, Fig. 5 (interlocking diamonds)](http://large.stanford.edu/courses/2012/ph250/lee2/docs/art6.pdf) - article, read only - reference: diamond rows on one layer, columns on the other

### Draw it like this

Two interleaved sets of diamonds on a 45 degree axis: rows in one teal tint, columns in a slightly bluer one, joined by thin necks; a crossing node where each row neck crosses a column neck. Nearly invisible until lit (ITO is transparent), then glowing in the grid colour #3FE0C8. Pitch is stylised (36 px), not to scale.

## Display pixels (RGB subpixels)

### Images

- [Nexus one screen microscope.jpg](https://commons.wikimedia.org/wiki/File:Nexus_one_screen_microscope.jpg) - CC BY 3.0 - Matthew Rollings - reference: separate red, green and blue emitters under magnification

### Draw it like this

Under the dimmed grid at macro zoom: a fine repeating pattern of small red, green and blue dots, dim so the grid stays the subject.

## Electric field lines (charge arcs)

### Images

- [Field lines parallel plates.svg](https://commons.wikimedia.org/wiki/File:Field_lines_parallel_plates.svg) - public domain - Sjlegg - reference: field lines bowing out at the edges of two electrodes (the fringe field a finger can reach)

### Draw it like this

Small amber arcs (#FFB238) springing from each row neck to the column neck at a crossing, three nested arcs per crossing, thin bright core with a soft wider halo. When a finger is near, the arcs nearest it bend upward toward the finger and turn skin coloured (#FF7A59): the field it "steals".

## Heat map of readings

### Images

- [Heatmap.png](https://commons.wikimedia.org/wiki/File:Heatmap.png) - public domain - Miguel Andrade - reference: a grid of cells coloured by value
- [C Heatmap.png](https://commons.wikimedia.org/wiki/File:C_Heatmap.png) - CC0 - DataScienseAJM - reference: smooth colour ramp across a matrix

### Draw it like this

Each grid cell tinted violet (#A874FF) in proportion to how far its reading dipped; untouched cells stay clear. The dip is a soft round blob a few cells wide with its peak under the fingertip; a crosshair marks its centre.

## Fingertip

### Images

- [Fingers.jpg](https://commons.wikimedia.org/wiki/File:Fingers.jpg) - public domain - CT Nehls - reference: finger proportions, nail, skin tone shading
- [Fingerprints close-up.jpg](https://commons.wikimedia.org/wiki/File:Fingerprints_close-up.jpg) - CC BY 2.0 - Kevin Dooley - reference: fingertip pad and ridge texture

### Draw it like this

Seen from above: a warm skin-tone finger with soft shading toward the edges, a pale nail with a lighter free edge and cuticle line, a slight knuckle crease. It hovers with a contact shadow that tightens as it lands. No hand or person beyond the finger.

## Ballpoint pen

### Images

- [Tip of a ballpoint pen.jpg](https://commons.wikimedia.org/wiki/File:Tip_of_a_ballpoint_pen.jpg) - CC0 - pandakekok9 - reference: metal tip and ball
- [Parts of a ballpoint pen.jpg](https://commons.wikimedia.org/wiki/File:Parts_of_a_ballpoint_pen.jpg) - CC0 - Pokéfan95 - reference: barrel, cap, refill proportions

### Draw it like this

A generic plastic stick pen, no brand: white barrel with a blue cap end and clip, a cone grip and a small metal tip. Lies on or points at the glass; a red cross appears when it fails to register.

## Knitted wool glove

### Images

- [Kathmandu gloves.jpg](https://commons.wikimedia.org/wiki/File:Kathmandu_gloves.jpg) - CC BY 2.0 - Lavenderstreak (Flickr) - reference: knit texture and colour of wool gloves

### Draw it like this

A fingertip of a knitted glove seen from above: rows of V stitches (each V a pair of tilted loops), soft grey wool, a slightly fuzzy edge, ribbing lines along the finger. Thick and soft; it rests on the glass without registering.

## Touchscreen glove (conductive thread)

### Images

- [Isotoner touch gloves BB E86 jeh.jpg](https://commons.wikimedia.org/wiki/File:Isotoner_touch_gloves_BB_E86_jeh.jpg) - CC0 - Jim.henderson - reference: touchscreen gloves with a contrasting patch on the fingertips (the brand is not shown)

### Draw it like this

The same generic knitted glove, with silver conductive thread worked into the fingertip stitches: those stitches light up silver (#DCE6F2) on "metal thread", and the readings under it dip. No brand label.

## Pinch gesture (two fingers)

### Images

- [Pinch.jpg](https://commons.wikimedia.org/wiki/File:Pinch.jpg) - CC0 - Andrew Pertsev - reference: thumb and index finger coming together

### Draw it like this

Two drawn fingertips on the glass, the index coming from the top and the thumb from the bottom, moving toward each other; two separate dips stay visible on the grid the whole time.

## Water drop on glass

### Images

- [Dark Field Water Drop (7275737770).jpg](https://commons.wikimedia.org/wiki/File:Dark_Field_Water_Drop_(7275737770).jpg) - CC BY 2.0 - Joe Dyer - reference: highlight and dark rim of a drop on a dark background
- [Drop-of-water-condensation-pattern-backgrounds-textures.jpg](https://commons.wikimedia.org/wiki/File:Drop-of-water-condensation-pattern-backgrounds-textures.jpg) - CC0 - Rupert Kittinger-Sereinig - reference: drops sitting on glass, sizes and shapes

### Draw it like this

Round domed drops: a clear body tinted blue (#4C8DFF), a bright specular highlight on the upper left, a darker refracting rim and a small caustic on the far side. A false tap ripple and a dip appear under each.

## Phone (Unspool CTA)

### Images

- [Glass-smartphone-table-2.jpg](https://commons.wikimedia.org/wiki/File:Glass-smartphone-table-2.jpg) - CC0 - MartinThoma - reference: phone front, bezel
- [Smartphone Use.jpg](https://commons.wikimedia.org/wiki/File:Smartphone_Use.jpg) - CC0 - Océanos y dados - reference: phone held upright

### Draw it like this

The house CTA phone (remotion/scenes/Desk.tsx PhoneScreen), unchanged apart from new screens: a camera viewfinder over a notes page (the snap), then a reel whose art is a mini touch grid, then the quiz. "unspool.cc" in lime in the app header.

## Notes page (CTA photo)

### Images

- [Written in moleskine.JPG](https://commons.wikimedia.org/wiki/File:Written_in_moleskine.JPG) - public domain - Homonihilis - reference: handwriting on a ruled page
- [Pen-writing-notes-studying.jpg](https://commons.wikimedia.org/wiki/File:Pen-writing-notes-studying.jpg) - CC0 - Tookapic (Pexels) - reference: ruled notebook page, blue ink

### Draw it like this

A cream ruled page with a red margin line and our own handwritten notes in blue ink (Caveat font): "Touchscreen = grid of / crossings; a finger / makes the reading dip", with a tiny sketch of a grid and a red circle. No name on the page.

## Spool (house mascot)

### Images

- [Spool, our own character (remotion/lib/Mascot.tsx)](remotion/lib/Mascot.tsx) - original house art - Unspool - no outside image

### Draw it like this

The house mascot, unchanged; it acts each line with the existing poses (point, open-palm, lean, hold with stopwatch, count, think, shrug, stop, facepalm, wave).
