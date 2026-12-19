# References: why one-chip laptops are fast

Owner rule (2026-12-13): every element on screen has a reference image recorded here (element -> image URL, licence). Owner, same day: "extremely realistic animated, not photos": every product is drawn and animated in code from these references; no photo appears in a frame. Real logos only on the real brand's product, from Commons vector files (assets/LICENSES.md).


### Search log

- Wikimedia Commons (rest.php search, upload.wikimedia.org downloads 5 s apart; api.php search mostly HTTP 429 all session), Openverse (licence taken from Openverse metadata where marked; 429 often, retried with 9-90 s spacing). live.staticflickr.com is blocked by this session's proxy, so Flickr results are cited from Openverse metadata and were not downloaded.
- Elements with no downloadable free image after honest tries are covered by cited web pages (read only): laptop screen app UI (Apple HIG), GDDR7 (Micron).

## MacBook Pro 14 (Apple M5 laptop)

### Images

- [A 2021 14-inch Silver MacBook Pro.jpg](https://commons.wikimedia.org/wiki/File:A_2021_14-inch_Silver_MacBook_Pro.jpg) - CC BY-SA 4.0 - Oops4321 - reference (main): proportions, keyboard well, grilles, trackpad, notch; not shown in frames
- [M3 Macbook Pro 14 inch Space Grey model.jpg](https://commons.wikimedia.org/wiki/File:M3_Macbook_Pro_14_inch_Space_Grey_model.jpg) - CC BY-SA 4.0 - Kyu3a - reference: same 14-inch body, notch and bezel
- [Apple Macbook Pro 14" 2021 - Keyboard.png](https://commons.wikimedia.org/wiki/File:Apple_Macbook_Pro_14%22_2021_-_Keyboard.png) - CC BY 3.0 - Gyasi Linje - reference: keyboard, Touch ID key, speaker grilles
- [Apple Macbook Pro 14" 2021 - Back cover.png](https://commons.wikimedia.org/wiki/File:Apple_Macbook_Pro_14%22_2021_-_Back_cover.png) - CC BY 3.0 - Gyasi Linje - reference: lid and logo position

### Draw it like this

Silver aluminium unibody, open about 110°, seen from the front a little above. Black glass bezel with a notch, full black keyboard well with speaker grilles either side, wide trackpad. The 14-inch M5 model keeps this body, so the 2021 photo is factual. Neutral silver aluminium with a fine brushed grain and a slow light sweep; black keycaps with white legends; a thin aluminium rim round the black glass.

### How the references changed the art

Drawn in code from these photos (owner: animated, not photos): the keyboard layout, grille width, trackpad size and the notch follow the photos; the screen UI is mapped onto the drawn glass with a homography.

## Gaming laptop (RTX 5060 Laptop)

### Images

- [Lenovo Legion Y7000P Eclipse Gray Laptop.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_Legion_Y7000P_Eclipse_Gray_Laptop.jpg) - CC0 - HuangWending18072009 - reference: dark-grey chassis, hinge, deck
- [Lenovo legion (laptop) & Lenovo 400 Wireless (Mouse) IMG 6309ab.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_legion_(laptop)_&_Lenovo_400_Wireless_(Mouse)_IMG_6309ab.jpg) - CC BY-SA 4.0 - Atudu - reference: backlit keyboard with number pad, large trackpad
- [MSI Gaming Laptop on wood floor.jpg](https://commons.wikimedia.org/wiki/File:MSI_Gaming_Laptop_on_wood_floor.jpg) - CC0 - Kurt Kaiser - reference: rear vents, thicker base

### Draw it like this

Round 9: a dark gunmetal gaming laptop, clearly unlike the thin silver Mac: about twice as thick, an angular hinge bar with rear vents, a full keyboard with number pad and a cyan backlight, a large offset trackpad, side vent slots and a thin RGB strip along the front lip. Built in 3D (base and lid as blocks with real thickness, lid open ~106 degrees) at a 3/4 angle with a contact shadow and a floor reflection. No maker logo and no sticker (the NVIDIA mark is on its chip badge).

### How the references changed the art

Drawn in code in CSS 3D (remotion/lib/studio/three.tsx Laptop3D); thickness, rear vents and the backlit number pad come from these references.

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
- [NVIDIA logo.svg](https://commons.wikimedia.org/wiki/File:NVIDIA_logo.svg) - Apache License 2.0 (trademark) - Nvidia - used: eye mark + wordmark on the RTX tile

### Draw it like this

A glossy glass tile above each laptop on a thin leader line: the maker's mark, the real chip name (Apple M5 / RTX 5060 Laptop) and one factual sub-line (one chip · 16 GB shared / graphics card · own 8 GB).

### How the references changed the art

Both tiles share one style: the mark at the same height in the inner box (Apple mark 54 px, NVIDIA eye 52 px), the NVIDIA wordmark left-aligned with the chip name; sub-lines are facts from research.md.

## Apple logo

### Images

- [Apple logo black.svg](https://commons.wikimedia.org/wiki/File:Apple_logo_black.svg) - Public domain (trademark) - Original: Rob Janoff - used in the render (assets/apple-logo.svg, inline path in common.tsx)

### Draw it like this

Only on the Apple chip's badge and etched on Apple's own package lid. White on the dark tile. Never next to Unspool.

### How the references changed the art

Official mark from Commons, not redrawn.

## NVIDIA logo

### Images

- [NVIDIA logo.svg](https://commons.wikimedia.org/wiki/File:NVIDIA_logo.svg) - Apache License 2.0 (trademark of NVIDIA) - Nvidia - used in the render (assets/nvidia-logo-full.svg, paths inline in common.tsx)
- [Nvidia logo.svg](https://commons.wikimedia.org/wiki/File:Nvidia_logo.svg) - Public domain (trademark) - Nvidia - reference: wordmark

### Draw it like this

Only on the RTX 5060 Laptop's badge tile: the green (#76B900) eye mark at the Apple mark's height, the white wordmark above the chip name, in the file's own proportions. No sticker, no squashing.

### How the references changed the art

Owner 2026-12-13: "the Nvidia logo should fit in the element": replaced the green sticker patch with the full official mark.

## Gaming laptop interior

### Images

- [Laptop Heatsink.jpg](https://commons.wikimedia.org/wiki/File:Laptop_Heatsink.jpg) - CC BY-SA 4.0 - Saud - reference: laptop heat pipes, copper cold plates, fin stack
- [ThinkPad X220 CPU cooling system (fan and heatsink assembly)](https://commons.wikimedia.org/w/index.php?curid=178324803) - CC BY-SA 4.0 (Openverse metadata) - Siarhei Besarab - reference: blower fan + heat pipe assembly in a laptop
- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: solder mask, traces, passives, silkscreen

### Draw it like this

Top-down into a 16-inch gaming laptop with the bottom cover off: magnesium tray with screw posts; the mainboard across the rear half (dark green-black solder mask, copper traces, vias, passives, silkscreen); a blower fan in each rear corner with copper fin stacks at the vents; the processor and the graphics chip as bare dies on their substrates in the middle; the battery across the front half; speakers in the front corners.

### How the references changed the art

Replaces the desktop photo (and its GIGABYTE / GEFORCE branding): the script compares laptops, so the inside is a laptop. Fans, heat pipes and fin stacks follow the heatsink photos; the cooler lifts off on "PC" to show the chips.

## Laptop fans and heat pipes

### Images

- [Centrifugal Cooling Fan.jpg](https://commons.wikimedia.org/wiki/File:Centrifugal_Cooling_Fan.jpg) - CC BY-SA 4.0 - Saud - reference: blower blades and hub
- [Laptop Heatsink.jpg](https://commons.wikimedia.org/wiki/File:Laptop_Heatsink.jpg) - CC BY-SA 4.0 - Saud - reference: three flattened copper pipes

### Draw it like this

31 curved blades round a dark hub, spinning; three copper heat pipes from the cold plates to both fin stacks.

### How the references changed the art

Blade count and curve, pipe colour and routing.

## Processor (bare die on the laptop board)

### Images

- [Das Innenleben eines Gaming-PCs aus 2021 20211126 HOF08240 RAW-Export 20220714004132.png](https://commons.wikimedia.org/wiki/File:Das_Innenleben_eines_Gaming-PCs_aus_2021_20211126_HOF08240_RAW-Export_20220714004132.png) - CC BY 4.0 - PantheraLeo1359531 - reference: where the processor sits relative to RAM and graphics
- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: the die's look

### Draw it like this

A mirror-like rectangular die on a green substrate with gold pads and passives round it; outlined gold when named.

### How the references changed the art

Bare die (as laptop chips are) instead of a desktop tower cooler.

## Graphics chip and its GDDR memory

### Images

- [RTX 3060 12GB GDDR6 with GA104.png](https://commons.wikimedia.org/wiki/File:RTX_3060_12GB_GDDR6_with_GA104.png) - CC0 - Inobump - reference: GDDR packages placed tight round the GPU die
- [MSI GeForce RTX 3070 VENTUS 3X OC.jpg](https://commons.wikimedia.org/wiki/File:MSI_GeForce_RTX_3070_VENTUS_3X_OC.jpg) - CC BY 4.0 - TheStriker - reference: GPU board components
- [Micron GDDR7 product page](https://www.micron.com/products/memory/graphics-memory/gddr7) - web page, read only - Micron - reference: GDDR7 package look

### Draw it like this

A larger bare die on its own substrate with four black GDDR7 packages (16 Gb each = 8 GB) round it, etched "GDDR7 16Gb"; lit green; its own memory is also drawn as a locker.

### How the references changed the art

GDDR placement copies the RTX 3060 board.

## RAM stick (DDR5 SO-DIMM)

### Images

- [SK hynix 16GB DDR5-5600 UDIMM HMCG78AGBUA084N BA.jpg](https://commons.wikimedia.org/wiki/File:SK_hynix_16GB_DDR5-5600_UDIMM_HMCG78AGBUA084N_BA.jpg) - CC BY-SA 4.0 - ITEagle Europe - Sebastiaan Broekhoven - reference (macro): DRAM packages, PMIC, label, gold fingers, notch
- [RAM Module (SDRAM-DDR4).jpg](https://commons.wikimedia.org/wiki/File:RAM_Module_(SDRAM-DDR4).jpg) - CC BY-SA 4.0 - ElooKoN - reference: Spool's RAM prop

### Draw it like this

Laptop RAM: two SO-DIMMs stacked in their slots with metal latches; in the macro a green solder-mask PCB, four black DRAM packages with etched markings, a row of passives, the PMIC, a white label, gold contact fingers with the off-centre notch, shallow depth of field; chips heat red on "burns energy".

### How the references changed the art

Drawn in code from the module photo (no vendor names), as a SO-DIMM to match the laptop.

## PCIe lanes

### Images

- [Pci Express Slot.png](https://commons.wikimedia.org/wiki/File:Pci_Express_Slot.png) - CC0 - Lucianolll - reference: PCIe as the link to graphics
- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: parallel copper trace bundles

### Draw it like this

In a laptop there is no slot: the processor reaches the graphics chip over a bundle of parallel copper traces; they light gold and carry the photocopies; the hallway stands in for them.

### How the references changed the art

Trace bundle routed under the chips like the board photo's buses.

## M.2 SSD and battery

### Images

- [Laptop Heatsink.jpg](https://commons.wikimedia.org/wiki/File:Laptop_Heatsink.jpg) - CC BY-SA 4.0 - Saud - reference: laptop interior context
- [Lenovo Legion Y7000P Eclipse Gray Laptop.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_Legion_Y7000P_Eclipse_Gray_Laptop.jpg) - CC0 - HuangWending18072009 - reference: 16-inch chassis proportions

### Draw it like this

An M.2 2280 SSD with controller and two NAND packages; a black three-cell battery across the front half with a printed rating label; generic, no brand.

### How the references changed the art

Proportions of a 16-inch chassis.

## Apple M-series package

### Images

- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - reference: layout of SoC + memory packages, markings; not shown in frames

### Draw it like this

The SoC under a metal lid in the middle, two memory packages beside it on one substrate, printed markings. We use the M1 Pro photo as the family layout and label it "One chip + its memory" (M5 specs are cited separately).

### How the references changed the art

Drawn in code: substrate with gold pads and passives, two LPDDR packages with etched markings, the SoC under a polished brushed lid with the Apple mark; the die is revealed by a wipe over the lid; light sweeps across.

## Die (core blocks)

### Images

- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: how core blocks, cache and I/O sit on a die
- [Nvidia G70 die shot - 28224557879.jpg](https://commons.wikimedia.org/wiki/File:Nvidia_G70_die_shot_-_28224557879.jpg) - Public domain - Martijn Boer - reference: GPU cores as repeated blocks

### Draw it like this

Silicon with a fine logic pattern; CPU cores as a cluster of purple blocks, GPU cores as a larger grid of green blocks, lime cache and memory interfaces (the shared memory) along the edges.

### How the references changed the art

Block shapes, repetition and edge I/O follow the die shots; colours are the video's code (purple / green / lime, round 11).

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

## Isometric 3D product view

### Images

- [ThinkPad X220 CPU cooling system (fan and heatsink assembly)](https://commons.wikimedia.org/w/index.php?curid=178324803) - CC BY-SA 4.0 (Openverse metadata) - Siarhei Besarab - reference: a laptop board part seen from above at an angle, parts standing proud of the board
- [Laptop Heatsink.jpg](https://commons.wikimedia.org/wiki/File:Laptop_Heatsink.jpg) - CC BY-SA 4.0 - Saud - reference: copper parts at a 3/4 angle, side faces and shadows
- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - reference: package thickness, lid bevel, memory packages beside the SoC

### Draw it like this

Boards, the package and the RAM stick seen from above at a tilt (about 45-70 degrees) with a slow orbit: every chip a block with real side faces, a bevelled top, a soft drop shadow; engraved part text with a light lip; a moving specular sweep on lids and dies; solder balls along the package edge.

### How the references changed the art

Built in CSS 3D in code (remotion/lib/studio/three.tsx, iso.tsx); angles, thickness and shadows follow the photos; nothing traced.

## MacBook Pro logic board (inside the Mac)

### Images

- [Logic Board of MacBook Pro Laptop (Motherboard) (17304506139).jpg](https://commons.wikimedia.org/wiki/File:Logic_Board_of_MacBook_Pro_Laptop_(Motherboard)_(17304506139).jpg) - CC BY 2.0 - Tony Webster - reference: a MacBook Pro logic board: dark board, the processor package in the middle, connectors along the edges
- [Apple M1 Pro.png](https://commons.wikimedia.org/wiki/File:Apple_M1_Pro.png) - CC0 - Henriok - reference: the package with its memory packages beside the SoC

### Draw it like this

Round 10 (the journey): the Mac's keyboard deck lifts off and the camera goes inside: an aluminium bottom case with screw posts, the logic board across the top with the M5 package in its middle, one fan, six battery cells below and speakers at both ends. The package then fills the frame and the camera goes into one of its memory packages.

### How the references changed the art

Drawn in code (remotion/lib/studio/journey.tsx MacInside); layout after the teardown photo, nothing traced; the package is the same one as before, scaled into the laptop.

## Macro: DRAM package surface, BGA balls and 0402 parts

### Images

- [SK hynix 16GB DDR5-5600 UDIMM HMCG78AGBUA084N BA.jpg](https://commons.wikimedia.org/wiki/File:SK_hynix_16GB_DDR5-5600_UDIMM_HMCG78AGBUA084N_BA.jpg) - CC BY-SA 4.0 - ITEagle Europe - Sebastiaan Broekhoven - reference: laser-engraved marking on a DRAM package, its grain and pin-1 dimple
- [Ball Grid Array (flickr)](https://www.flickr.com/photos/7656600@N06/29136048780) - CC BY 2.0 (Openverse metadata) - coniferconifer - reference: the ball row under a package edge
- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: 0402 capacitors (tan) and resistors (black), silkscreen, gold pads

### Draw it like this

The deepest zoom (about 20x on the board): one DRAM package fills the frame; moulded epoxy with a fine grain, a pin-1 dimple, a laser-engraved marking that types on as the camera arrives (our own made-up part text), a light sweep; the package lifts a little to show its solder balls; round it 0402 parts with their silkscreen and gold pads. The same macro treatment for an LPDDR5X package on the M5.

### How the references changed the art

Vector art drawn 14x larger and scaled down in its own 3D layer so it stays sharp at 20x (iso.tsx HiLeaf, MacroChipTop, MacroSurround). Marking text is ours, not a real part number.

## Processor tower (the thinker's study)

### Images

- [Office building with lit windows at night, São Paulo.jpg](https://commons.wikimedia.org/wiki/File:Office_building_with_lit_windows_at_night,_São_Paulo.jpg) - CC0 - Wilfredo Rodríguez (Wilfredor) - reference: a block of warm lit windows at night
- [Schreibtisch mit Bankers Lamp 2015 (cropped).jpg](https://commons.wikimedia.org/w/index.php?curid=142946233) - CC BY-SA 4.0 (Openverse metadata) - VSchagow - reference: warm desk-lamp light

### Draw it like this

The metaphor grows out of the hardware: on "the thinker" the processor die extrudes upward into a small tower whose windows light up purple standing on its substrate; on "locker" the four GDDR7 packages rise into green-steel lockers; on "library" the DDR5 packages rise into bookshelves; the PCIe lanes become the hallway at ground level; the M5 lid becomes a round table with a glowing ring seen from above.

### How the references changed the art

Drawn in code (iso.tsx BoardContent: tower, lockers, shelves params; PkgContent ring); our own shapes and colours.

## Part light-up (each part in its own colour)

### Images

- [Office building with lit windows at night, São Paulo.jpg](https://commons.wikimedia.org/wiki/File:Office_building_with_lit_windows_at_night,_São_Paulo.jpg) - CC0 - Wilfredo Rodríguez (Wilfredor) - reference: rows of office lights, some on, some off
- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: the die the cells sit over

### Draw it like this

Round 11 (owner: "look how it highlights a component"): each part has its own colour, the same as its caption box: processor purple, graphics green, RAM amber, shared memory lime. Before its word the part stands up grey with dark cells; on the word its cells switch on in its colour from the bottom row up over about 0.4 s, like office lights coming on, with a soft glow spilling onto the board round its base; parts not being named stay dark, and a part named earlier keeps a dim glow.

### How the references changed the art

Drawn in code (iso.tsx HL, Cells, litSide; journey ev cpuLit / gpuLit / ramLit); our own cell pattern.

## Circuit traces on a lit die

### Images

- [Intel Core i9-13900K Labelled Die Shot.jpg](https://commons.wikimedia.org/wiki/File:Intel_Core_i9-13900K_Labelled_Die_Shot.jpg) - CC0 - JmsDoug and Fritzchens Fritz - reference: block layout and fine routing on a die
- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: right-angle traces with 45-degree corners and vias

### Draw it like this

On the lit part's die, thin paths with 45-degree corners and small via rings trace across the top in the part's colour; bright pulses run along them so the part looks at work.

### How the references changed the art

Drawn in code at 10x and scaled down so it stays sharp up close (iso.tsx CircuitTrace); the paths are generated, not traced from the photos.

## Hand-off trace along the board

### Images

- [A790GXH-128M-Motherboard.jpg](https://commons.wikimedia.org/wiki/File:A790GXH-128M-Motherboard.jpg) - CC BY-SA 3.0 - Evan-Amos - reference: copper traces running between parts on a board

### Draw it like this

Before the camera moves to the next part, a glowing trace in that part's colour runs along the board from the part we are on toward it (purple into the processor, green to the graphics chip, amber to the RAM), and the camera follows it.

### How the references changed the art

Drawn in code (iso.tsx HandOff, HANDOFF paths; journey ev hoCpu / hoGpu / hoRam).

## Part callout (ring, leader line, three lines)

### Images

- [Bicycle diagram-en.svg](https://commons.wikimedia.org/wiki/File:Bicycle_diagram-en.svg) - CC BY 3.0 - Al2 - reference: a labelled technical drawing, thin leader lines from parts to their names

### Draw it like this

A small ring dot sits on the part in its colour; a thin leader line runs to a label in the dark top of the frame. Three lines, each appearing as the voice says it: the part type in spaced capitals (PROCESSOR), the real model in grey (Core Ultra 7 255HX, RTX 5060 Laptop GPU, DDR5 SO-DIMM, Apple M5), and the metaphor in the dimmest text (the thinker, its own small locker, the main library). It fades when the camera leaves the part.

### How the references changed the art

Drawn in code (journey.tsx part callouts); the CPU model is a real RTX 5060 laptop configuration (research.md).

## Desk lamp

### Images

- [Schreibtisch mit Bankers Lamp 2015 (cropped).jpg](https://commons.wikimedia.org/w/index.php?curid=142946233) - CC BY-SA 4.0 (Openverse metadata) - VSchagow - reference: desk lamp light pool on a desk

### Draw it like this

Round 9: a small green banker's-style lamp stands on the board beside the processor and throws a warm pool onto the chip (the thinker).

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

Round 9: built on the board. A green-steel locker rises out of the board beside the graphics chip (its own 8 GB); in the hallway, rows of blue-grey lockers rise along both sides of the PCIe trace. Vent slots, handle, a door that opens.

### How the references changed the art

Vent slots and door handle from the photos; standing cards in 3D on the board.

## Library bookshelves

### Images

- [Binhai library bookshelves](https://commons.wikimedia.org/w/index.php?curid=65006627) - CC0 (Openverse metadata) - Muzzleflash - reference
- [Old Library Bookshelves, Macquarie University](https://commons.wikimedia.org/w/index.php?curid=10893256) - CC BY-SA 3.0 (Openverse metadata) - Mw12310 - reference: wooden shelves, mixed spines

### Draw it like this

Round 9: four small dark-wood shelves rise out of the RAM stick on the board (the main library), spines in many muted colours and heights, a teal tint.

### How the references changed the art

Bay and row proportions, spine variety; built on the real object.

## School hallway

### Images

- [Custer County District High School, Miles City (flickr)](https://www.flickr.com/photos/30512529@N00/187427874) - CC BY 2.0 (Openverse metadata) - dave_mcmt - reference: corridor lined with lockers
- [Halls (flickr)](https://www.flickr.com/photos/83760546@N05/9276872075) - CC BY 2.0 (Openverse metadata) - Josh Meek - reference: one-point perspective corridor, ceiling lights
- [JCHS hallway with lockers (1914).jpg](https://commons.wikimedia.org/wiki/File:JCHS_hallway_with_lockers_(1914).jpg) - Public domain - Pennell - reference

### Draw it like this

Round 9: the hallway is the PCIe trace itself. A low camera looks down the copper trace between the processor and the graphics chip; lockers rise on both sides, photocopies travel along it, the rows close in on "narrow".

### How the references changed the art

Corridor perspective from the photos, built on the board instead of a separate cartoon hallway.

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

Round 9: a round gold table rises out of the M5 package with a lime ring (shared memory); the processor (purple block) and graphics (green block) sit at it and read one page, beams to the page; the extra copy flies away on "no copies".

### How the references changed the art

Warm brass table top from the lamp photos; built on the real package.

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
