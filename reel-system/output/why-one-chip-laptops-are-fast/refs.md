# References: why one-chip laptops are fast

Owner rule (2026-12-13): every element on screen has a reference image recorded here (element -> image URL, licence). Real products are photoreal from these references or composited from the free-licensed photos in `assets/` (see assets/LICENSES.md); real logos only on the real brand's product, from Commons vector files.


### Search log

- Wikimedia Commons (rest.php search, upload.wikimedia.org downloads 5 s apart; api.php search mostly HTTP 429 all session), Openverse (licence taken from Openverse metadata where marked; 429 often, retried with 9-90 s spacing). live.staticflickr.com is blocked by this session's proxy, so Flickr results are cited from Openverse metadata and were not downloaded.
- Elements with no downloadable free image after honest tries are covered by cited web pages (read only): laptop screen app UI (Apple HIG), GDDR7 (Micron).

## MacBook Pro 14 (Apple M5 laptop)

### Images

- [A 2021 14-inch Silver MacBook Pro.jpg](https://commons.wikimedia.org/wiki/File:A_2021_14-inch_Silver_MacBook_Pro.jpg) - CC BY-SA 4.0 - Oops4321 - used in the render (assets/macbook-pro-14.png: cut out, graded neutral silver)
- [M3 Macbook Pro 14 inch Space Grey model.jpg](https://commons.wikimedia.org/wiki/File:M3_Macbook_Pro_14_inch_Space_Grey_model.jpg) - CC BY-SA 4.0 - Kyu3a - reference: same 14-inch body, notch and bezel
- [Apple Macbook Pro 14" 2021 - Keyboard.png](https://commons.wikimedia.org/wiki/File:Apple_Macbook_Pro_14%22_2021_-_Keyboard.png) - CC BY 3.0 - Gyasi Linje - reference: keyboard, Touch ID key, speaker grilles
- [Apple Macbook Pro 14" 2021 - Back cover.png](https://commons.wikimedia.org/wiki/File:Apple_Macbook_Pro_14%22_2021_-_Back_cover.png) - CC BY 3.0 - Gyasi Linje - reference: lid and logo position

### Draw it like this

Silver aluminium unibody, open about 110°, seen from the front a little above. Black glass bezel with a notch, full black keyboard well with speaker grilles either side, wide trackpad. The 14-inch M5 model keeps this body, so the 2021 photo is factual. Neutral silver (the source photo is warm; we graded it).

### How the references changed the art

Replaced our flat cartoon laptop with the real photo cut out on black; the screen UI is mapped onto the photographed glass with a homography so the bezel and notch stay real.

## Gaming laptop (RTX 5060 Laptop)

### Images

- [Lenovo Legion Y7000P Eclipse Gray Laptop.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_Legion_Y7000P_Eclipse_Gray_Laptop.jpg) - CC0 - HuangWending18072009 - reference: dark-grey chassis, hinge, deck
- [Lenovo legion (laptop) & Lenovo 400 Wireless (Mouse) IMG 6309ab.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_legion_(laptop)_&_Lenovo_400_Wireless_(Mouse)_IMG_6309ab.jpg) - CC BY-SA 4.0 - Atudu - reference: backlit keyboard with number pad, large trackpad
- [MSI Gaming Laptop on wood floor.jpg](https://commons.wikimedia.org/wiki/File:MSI_Gaming_Laptop_on_wood_floor.jpg) - CC0 - Kurt Kaiser - reference: rear vents, thicker base

### Draw it like this

Dark-grey (not black) chassis, thicker than the Mac, a full keyboard with number pad and a white/blue backlight, a large offset trackpad, rear and side vents, a GeForce sticker on the palm rest. No maker logo (we draw a generic body, so only the GPU's own sticker appears).

### How the references changed the art

Drawn in code as a layered photoreal body (lid, deck, keys in perspective, trackpad, vents) because the free photos are cropped or angled; the backlight, vents and sticker come straight from these references.

## Laptop screen app UI

### Images

- [macOS window anatomy (Apple Human Interface Guidelines, Windows)](https://developer.apple.com/design/human-interface-guidelines/windows) - web page, read only - Apple - reference: title bar, traffic lights, sidebar + content layout
- [A 2021 14-inch Silver MacBook Pro.jpg](https://commons.wikimedia.org/wiki/File:A_2021_14-inch_Silver_MacBook_Pro.jpg) - CC BY-SA 4.0 - Oops4321 - reference: screen size and notch

### Draw it like this

A real-looking app: title bar with three window buttons, a sidebar (Notes, Chapter 3 · Memory, Lecture 9 slides, Reel drafts, Exports), a document window with small readable lines, an Exporting card with a progress bar, and the big % on top. Our own content; no real app's screenshot.

### How the references changed the art

Open-licence libraries hold no app screenshots, so the layout follows the platform's window guide (cited) and our own content.

## Chip badge tile

### Images

- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - reference: the chip name printed on the real package
- [Nvidia logo.svg](https://commons.wikimedia.org/wiki/File:Nvidia_logo.svg) - Public domain (trademark) - Nvidia - reference: NVIDIA's own green badge

### Draw it like this

A glossy glass tile above each laptop on a thin leader line: the maker's mark, the real chip name (Apple M5 / RTX 5060 Laptop) and one factual sub-line (one chip · 16 GB shared / graphics card · own 8 GB).

### How the references changed the art

Chip names and marks match what is printed on the real parts; the sub-lines are facts from research.md.

## Apple logo

### Images

- [Apple logo black.svg](https://commons.wikimedia.org/wiki/File:Apple_logo_black.svg) - Public domain (trademark) - Original: Rob Janoff - used in the render (assets/apple-logo.svg, inline path in common.tsx)

### Draw it like this

Only on the Apple chip's badge and on Apple's own package photo. White on the dark tile. Never next to Unspool.

### How the references changed the art

Official mark from Commons, not redrawn.

## NVIDIA logo

### Images

- [Nvidia logo.svg](https://commons.wikimedia.org/wiki/File:Nvidia_logo.svg) - Public domain (trademark) - Nvidia - used in the render (assets/nvidia-logo.svg, inline path in common.tsx)

### Draw it like this

Only on the RTX 5060 Laptop's badge and its GeForce sticker on the gaming laptop. White wordmark on NVIDIA green.

### How the references changed the art

Official wordmark from Commons.

## PC interior and motherboard

### Images

- [Das Innenleben eines Gaming-PCs aus 2021 20211126 HOF08240 RAW-Export 20220714004132.png](https://commons.wikimedia.org/wiki/File:Das_Innenleben_eines_Gaming-PCs_aus_2021_20211126_HOF08240_RAW-Export_20220714004132.png) - CC BY 4.0 - PantheraLeo1359531 - used in the render (assets/pc-inside.jpg: cropped, feathered to black)
- [Das Innenleben eines Gaming-PCs aus 2021 20211126 HOF08241 RAW-Export 20220714004133.png](https://commons.wikimedia.org/wiki/File:Das_Innenleben_eines_Gaming-PCs_aus_2021_20211126_HOF08241_RAW-Export_20220714004133.png) - CC BY 4.0 - PantheraLeo1359531 - reference: other angle
- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: top-down board layout

### Draw it like this

Top-down into a real tower: CPU cooler upper left, RAM slots to its right, the graphics card across the lower half in the top PCIe x16 slot. Parts are lit with dashed outlines in their colours (gold CPU, teal RAM, violet GPU); the rest dims.

### How the references changed the art

Replaced the isometric drawn board with the real photo; part positions for labels come from the photo itself.

## Processor (CPU and cooler)

### Images

- [Das Innenleben eines Gaming-PCs aus 2021 20211126 HOF08240 RAW-Export 20220714004132.png](https://commons.wikimedia.org/wiki/File:Das_Innenleben_eines_Gaming-PCs_aus_2021_20211126_HOF08240_RAW-Export_20220714004132.png) - CC BY 4.0 - PantheraLeo1359531 - used (same photo): tower cooler over the CPU socket

### Draw it like this

Tower cooler with fan over the socket, upper left of the board; outlined gold.

### How the references changed the art

Label anchor on the cooler, as in the photo.

## Graphics card

### Images

- [Das Innenleben eines Gaming-PCs aus 2021 20211126 HOF08240 RAW-Export 20220714004132.png](https://commons.wikimedia.org/wiki/File:Das_Innenleben_eines_Gaming-PCs_aus_2021_20211126_HOF08240_RAW-Export_20220714004132.png) - CC BY 4.0 - PantheraLeo1359531 - used (same photo): GeForce RTX card
- [MSI GeForce RTX 3070 VENTUS 3X OC.jpg](https://commons.wikimedia.org/wiki/File:MSI_GeForce_RTX_3070_VENTUS_3X_OC.jpg) - CC BY 4.0 - TheStriker - reference: shroud, fans, PCIe edge

### Draw it like this

Long card across the lower board, shroud and heatsink fins visible; outlined violet. Its own memory is shown as a locker.

### How the references changed the art

Thumbnails cropped from the real card in the merge shot.

## RAM stick (DDR5 module)

### Images

- [SK hynix 16GB DDR5-5600 UDIMM HMCG78AGBUA084N BA.jpg](https://commons.wikimedia.org/wiki/File:SK_hynix_16GB_DDR5-5600_UDIMM_HMCG78AGBUA084N_BA.jpg) - CC BY-SA 4.0 - ITEagle Europe - Sebastiaan Broekhoven - used in the render (assets/ddr5-module.jpg: cropped) for the macro
- [RAM Module (SDRAM-DDR4).jpg](https://commons.wikimedia.org/wiki/File:RAM_Module_(SDRAM-DDR4).jpg) - CC BY-SA 4.0 - ElooKoN - reference: Spool's RAM prop (green PCB, black chips, gold fingers, notch)

### Draw it like this

Green PCB, a row of black DRAM packages with printed part numbers, the PMIC, gold contact fingers with the key notch off-centre. Macro: shallow depth of field, chips heat up red on "burns energy".

### How the references changed the art

The macro is the real module photo; Spool's prop copies its proportions and the off-centre notch.

## PCIe slot

### Images

- [Pci Express Slot.png](https://commons.wikimedia.org/wiki/File:Pci_Express_Slot.png) - CC0 - Lucianolll - reference: x16 slot under the graphics card

### Draw it like this

Long black x16 slot with the latch at one end; the hallway stands in for it on screen.

### How the references changed the art

Hallway width narrows on "narrow"; the slot itself stays in the photo.

## Apple M-series package

### Images

- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - used in the render (assets/apple-m1-pro-package.png, rotated 90°)

### Draw it like this

The SoC under a metal lid in the middle, two memory packages beside it on one substrate, printed markings. We use the M1 Pro photo as the family layout and label it "One chip + its memory" (M5 specs are cited separately).

### How the references changed the art

Replaced our drawn SoC with the real package; the die is revealed by a wipe over the lid.

## Die (core blocks)

### Images

- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: how core blocks, cache and I/O sit on a die
- [Nvidia G70 die shot - 28224557879.jpg](https://commons.wikimedia.org/wiki/File:Nvidia_G70_die_shot_-_28224557879.jpg) - Public domain - Martijn Boer - reference: GPU cores as repeated blocks

### Draw it like this

Silicon with a fine logic pattern; CPU cores as a cluster of gold blocks, GPU cores as a larger grid of violet blocks, teal cache and memory interfaces along the edges.

### How the references changed the art

Block shapes, repetition and edge I/O follow the die shots; colours are the video's code (gold / violet / teal).

## BGA solder balls

### Images

- [Ball Grid Array (flickr)](https://www.flickr.com/photos/7656600@N06/29136048780) - CC BY 2.0 (Openverse metadata) - coniferconifer - reference: ball grid under a package
- [BGA-High-Temperature-Soldering-Tin-Ball](https://commons.wikimedia.org/w/index.php?curid=164973057) - CC BY-SA 4.0 (Openverse metadata) - Pequenosoldador - reference: ball size and sheen

### Draw it like this

Shiny grey-silver spheres in a regular grid under the substrate; seen as a row peeking out of the package's lower edge.

### How the references changed the art

Added the ball row under the package (studio/world.tsx).

## Classroom desk and chalkboard

### Images

- [School, blackboard, wall-bars, gymnastic mat, school desk (Fortepan 75701)](https://commons.wikimedia.org/w/index.php?curid=50864251) - CC BY-SA 3.0 (Openverse metadata) - Fortepan / Adományozó - reference: blackboard above a wooden school desk
- [CCDHS Classroom, Miles City (flickr)](https://www.flickr.com/photos/30512529@N00/187432802) - CC BY 2.0 (Openverse metadata) - dave_mcmt - reference: classroom desk

### Draw it like this

Dark green chalkboard behind, a warm wooden desk top, a notebook and pencil; the processor chip sits on the desk under a lamp pool.

### How the references changed the art

Desk grain, board colour and lamp pool from the references.

## Desk lamp

### Images

- [Schreibtisch mit Bankers Lamp 2015 (cropped).jpg](https://commons.wikimedia.org/w/index.php?curid=142946233) - CC BY-SA 4.0 (Openverse metadata) - VSchagow - reference: desk lamp light pool on a desk

### Draw it like this

Dark arm lamp throwing a warm cone onto the desk.

### How the references changed the art

Cone and pool shape.

## Processor chip on the desk

### Images

- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - reference: metal lid on a green substrate, printed text
- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: CPU silicon under the lid

### Draw it like this

A square package: silver heat-spreader lid on a green substrate with gold pads around the edge; gold glow and sparks on "thinker". Also Spool's chip prop.

### How the references changed the art

Lid / substrate proportions from the photo.

## Locker

### Images

- [School lockers, National University of Singapore.jpg](https://commons.wikimedia.org/wiki/File:School_lockers,_National_University_of_Singapore.jpg) - Public domain - David - reference: steel locker doors, vents, handles
- [Custer County District High School, Miles City (flickr)](https://www.flickr.com/photos/30512529@N00/187427874) - CC BY 2.0 (Openverse metadata) - dave_mcmt - reference: a row of school lockers

### Draw it like this

A tall steel locker, blue-grey, with three vent slots at the top, a handle, and a door that swings open to show memory chips on shelves and an "8 GB" tag.

### How the references changed the art

Vent slots and door handle from the photos.

## Graphics memory chips (GDDR)

### Images

- [RTX 3060 12GB GDDR6 with GA104.png](https://commons.wikimedia.org/wiki/File:RTX_3060_12GB_GDDR6_with_GA104.png) - CC0 - Inobump - reference: GDDR chips around the GPU die
- [Micron GDDR7 product page](https://www.micron.com/products/memory/graphics-memory/gddr7) - web page, read only - Micron - reference: GDDR7 package look

### Draw it like this

Small black rectangular packages with printed markings, on the locker's shelves.

### How the references changed the art

Chips on the locker shelves copy the GDDR package look.

## Library bookshelves

### Images

- [Binhai library bookshelves](https://commons.wikimedia.org/w/index.php?curid=65006627) - CC0 (Openverse metadata) - Muzzleflash - reference
- [Old Library Bookshelves, Macquarie University](https://commons.wikimedia.org/w/index.php?curid=10893256) - CC BY-SA 3.0 (Openverse metadata) - Mw12310 - reference: wooden shelves, mixed spines

### Draw it like this

Tall dark-wood shelves, three bays by six rows, spines in many muted colours and heights; a teal scan sweep on "library".

### How the references changed the art

Bay and row proportions, spine variety.

## School hallway

### Images

- [Custer County District High School, Miles City (flickr)](https://www.flickr.com/photos/30512529@N00/187427874) - CC BY 2.0 (Openverse metadata) - dave_mcmt - reference: corridor lined with lockers
- [Halls (flickr)](https://www.flickr.com/photos/83760546@N05/9276872075) - CC BY 2.0 (Openverse metadata) - Josh Meek - reference: one-point perspective corridor, ceiling lights
- [JCHS hallway with lockers (1914).jpg](https://commons.wikimedia.org/wiki/File:JCHS_hallway_with_lockers_(1914).jpg) - Public domain - Pennell - reference

### Draw it like this

One-point perspective corridor lined with lockers, ceiling light panels, a glowing violet door at the far end (the graphics card); photocopies carried down it; it narrows on "narrow".

### How the references changed the art

Eye-level camera down a real corridor instead of a top-down diagram.

## Photocopy stack

### Images

- [Stack of Copy Paper.jpg](https://commons.wikimedia.org/wiki/File:Stack_of_Copy_Paper.jpg) - CC BY-SA 3.0 - Jonathan Joseph Bondhus - reference: a ream-style stack, edges and slight fan

### Draw it like this

A short stack of white sheets with grey text lines on top, slightly fanned; tints red-hot as copies burn energy. Also Spool's papers prop.

### How the references changed the art

Fanned edges and stack thickness.

## Library reading table and banker's lamps

### Images

- [Bankers lamp by Rob Pongsajapan.jpg](https://commons.wikimedia.org/wiki/File:Bankers_lamp_by_Rob_Pongsajapan.jpg) - CC BY 2.0 - Rob Pongsajapan - reference: green glass shade, brass stem
- [Schreibtisch mit Bankers Lamp 2015 (cropped).jpg](https://commons.wikimedia.org/w/index.php?curid=142946233) - CC BY-SA 4.0 (Openverse metadata) - VSchagow - reference: lamp on a wooden table

### Draw it like this

A wooden library table, a green-shaded banker's lamp at each reader, the processor and graphics chips as the two readers, one open book in the middle.

### How the references changed the art

Green shades and warm light pools from the photos.

## Open book

### Images

- [Yay for reading! (flickr)](https://www.flickr.com/photos/60206297@N00/2814356978) - CC BY 2.0 (Openverse metadata) - tachyondecay - reference: open book pages, gutter

### Draw it like this

One open book, two pages with text lines and a centre gutter shadow: the shared page both readers look at.

### How the references changed the art

Gutter shadow and page curve.

## Stopwatch

### Images

- [A mechanical stopwatch.jpg](https://commons.wikimedia.org/wiki/File:A_mechanical_stopwatch.jpg) - CC BY-SA 4.0 - Stephanie cheks - reference: Spool's stopwatch prop
- [Ca 1970 mechanical stopwatch by Herwins Switzerland.jpg](https://commons.wikimedia.org/w/index.php?curid=184934616) - CC BY 4.0 (Openverse metadata) - R. Henrik Nilsson - reference: crown and dial

### Draw it like this

Round chrome case, crown and button on top, white dial with ticks, one sweeping hand.

### How the references changed the art

Crown on top, white dial, one hand that turns.

## Phone (Unspool CTA)

### Images

- [Samsung Galaxy Trend 2 Lite - Front.jpg](https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Trend_2_Lite_-_Front.jpg) - CC BY 4.0 - Beamish4 - reference: phone front, bezel
- [Sony Xperia E3 (Black) - Front.jpg](https://commons.wikimedia.org/wiki/File:Sony_Xperia_E3_(Black)_-_Front.jpg) - CC BY-SA 4.0 - Beamish4 - reference: black glass front

### Draw it like this

A generic modern phone (no brand) with thin bezels and a pill camera cutout, showing Unspool's notes -> reel -> quiz screens (house CTA, unchanged).

### How the references changed the art

Generic body on purpose: no third-party brand next to Unspool.

## Spool (house mascot)

### Images

- [Spool, our own character (remotion/lib/Mascot.tsx)](remotion/lib/Mascot.tsx) - original house art - Unspool - no outside image; its props use the RAM, stopwatch, photocopy and chip references above

### Draw it like this

The house mascot, unchanged; new poses think and hold, props from the sections above.

### How the references changed the art

Props drawn from those references.
