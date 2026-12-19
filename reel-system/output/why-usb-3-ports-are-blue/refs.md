# References: why USB 3 ports are blue

Owner rule (2026-12-13): every element on screen has a reference recorded here (element -> image or document URL, licence). Everything in the frames is modelled in real 3D in code (three.js, remotion/lib/3d, remake of 2026-12-13; the first version was 2D in remotion/lib/studio/usb.tsx) from these references; no photo is in a frame and nothing is traced. The owner's reference reel (#8) only set the detail bar, the shot types and the pacing; it is not in the repo and nothing was copied from it. Licences accepted for images: CC0, CC BY, public domain (read on each file page on 2026-12-13). Technical shapes (contact positions, pin numbers, wire colours) come from the USB 3.0 specification (research.md), read only. No logo appears: the laptop, the phone and the controller chip are generic, no USB trident, no maker names. Reference images are not committed.

### 3D models (remake, 2026-12-13): which reference each mesh is built from

Each mesh is our own model, built from the sections below and from the specification's dimensions (research.md). Nothing is traced from a photo or from the owner's reference reel.

| Mesh (remotion/lib/3d) | Built from (sections in this file) |
|---|---|
| `laptopBase`: aluminium base, chamfer, side panel with HDMI, USB 2.0, USB 3.0, USB-C, jack, vents, charging ports, LED, keys, lid | Laptop side panel and ports; Charging ports; Sleep LED |
| `usbAReceptacle`: steel shell, tabs, tongue, 4 springs, 5 SuperSpeed blades, tails, legs | USB 3.0 receptacle (blue insert); USB 3.0 receptacle (contacts) |
| `usbAPlug` (USB 3.0 blue, USB 2.0 black, the yellow-port plug) | USB 3.0 plug; USB 2.0 plug |
| `board`, `qfn`, `crystal`, `sot23`, `smdPassives` | PCB with silkscreen and SMD parts; USB host controller (QFN) |
| `cableEnd`, `cableTube`: jacket, braid, foil, pairs, drain wires, strands | USB 3.0 cable cross-section |
| The clipped receptacle plus the sliding USB 2.0 plug | Cutaway: USB 2.0 plug in a USB 3.0 receptacle |
| `swatchCard`, `paperPage` | Pantone 300 C swatch card; USB-IF compliance update page (typeset) |
| `phone` | Phone lying on a desk |
| `desk` (walnut grain texture drawn in code) | Walnut desk |
| `hand` (generic hand with a knit sleeve, our own model) | Hand (generic 3D model) |

### Search log

- The pipeline refs stage (Commons api.php + Openverse) ran first; both answered HTTP 429 for almost every request this session (Openverse: "quota exhausted"), so it was stopped after one subject and its downloads were not used or kept.
- Commons was then queried by hand, slowly (User-Agent `reel-system/1.0 (reference image research)`), and each file page's licence read from its metadata.
- CC BY-SA files were skipped at the time (owner rule then: CC0, CC BY or PD only; owner decision 2026-12-13: CC BY-SA is now allowed as a reference only, never shown or committed). That ruled out the to-scale USB connector illustrations on Commons (CC BY-SA 4.0), so the receptacle and the cable section are drawn from the specification's figures and tables instead.

## Laptop side panel and ports

### Images

- [Lenovo Legion Y7000P Eclipse Gray Laptop.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_Legion_Y7000P_Eclipse_Gray_Laptop.jpg) - CC0 - HuangWending18072009 - reference: chassis proportions, deck, side ports along the base; the brand is NOT drawn
- [MSI Gaming Laptop on wood floor.jpg](https://commons.wikimedia.org/wiki/File:MSI_Gaming_Laptop_on_wood_floor.jpg) - CC0 - Kurt Kaiser - reference: a laptop base seen low from the side on wood, vents, thickness; the brand is NOT drawn

### Draw it like this

A generic aluminium laptop base (no maker, no logo) lying on a walnut desk, seen from its left side: bead-blasted aluminium with a polished chamfer along the top edge, a darker lower curve, a deck seam line, rubber feet. Left to right: HDMI (tapered opening, contact tongue), USB-A with a black insert (USB 2.0), USB-A with a blue insert (USB 3.0, #005EB8, Pantone 300 C per research.md), USB-C (pill with its mid-plate and 12 contacts drawn), 3.5 mm jack with a headset icon, nine vent slots, then two USB-A ports with yellow and red inserts and battery-bolt icons, and a sleep LED under a moon icon. Each port has a bright machined rim and a steel shell with retention dimples.

## USB 3.0 receptacle (blue insert)

### Images

- [USB 3.0 Specification, Rev 1.0 (2008), chapter 5 "Mechanical": 5.3.1.1 and the Standard-A receptacle figures](https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf) - USB-IF specification, read only (shapes and positions, nothing copied) - USB Implementers Forum - reference (main): two rows of contacts, the SuperSpeed blades toward the opening, the USB 2.0 springs further in; pin numbering
- [USB-IF Compliance Update 78, "Blue Pantone (color) in USB 3.0 Connectors"](https://compliance.usb.org/index.asp?Format=Standard&UpdateFile=USB3) - USB-IF, read only - reference: the insert colour (Pantone 300 C, recommended)

### Draw it like this

Face on, the opening of the receptacle: a steel shell with three retention tabs at the top and two at the bottom, a blue plastic tongue in the upper half, on the tongue's underside the front row of five gold blades (pins 9 8 7 6 5 left to right as seen from the front; pin 1 is on the left) and, deeper and smaller (perspective), the four gold USB 2.0 springs bent down toward the plug. Below the tongue the empty cavity where the plug goes. Lit blades glow ice blue (#7CC4FF) one by one; when the pairs are named, transmit orange and receive violet.

## USB 3.0 receptacle (contacts)

### Images

- [USB 3.0 Specification, Rev 1.0, 5.3.1.1 and Table 5-2 (Standard-A connector pin assignments)](https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf) - USB-IF specification, read only - USB Implementers Forum - reference (main): pins 1-4 VBUS, D-, D+, GND; pins 5-9 StdA_SSRX-, StdA_SSRX+, GND_DRAIN, StdA_SSTX-, StdA_SSTX+; two-tier contacts
- [Logic Board of MacBook Pro Laptop (Motherboard) (17304506139).jpg](https://commons.wikimedia.org/wiki/File:Logic_Board_of_MacBook_Pro_Laptop_(Motherboard)_(17304506139).jpg) - CC BY 2.0 - Tony Webster - reference: a laptop board: designators, 0402 parts, connectors at the board edge, chip markings (generic text only)

### Draw it like this

Top-down x-ray of the receptacle soldered at the board's front edge: the steel shell drawn as tinted glass with an edge highlight and a moving specular sweep, four shell legs in plated holes, the blue tongue, four long springs toward the back (pin 1 VBUS red, 2 D- and 3 D+ cyan, 4 GND white when lit), five short flat blades near the opening (SSTX orange, SSRX violet, GND_DRAIN white), through-hole pads for the USB 2.0 row behind the shell, a dashed silkscreen courtyard with "J1", "1" and "USB3.0". Pin tags read "NAME n" with the number dimmer. The pin colours for the lit state are ours (rules/visuals.md highlight rule), not the spec's.

## PCB with silkscreen and SMD parts

### Images

- [Logic Board of MacBook Pro Laptop (Motherboard) (17304506139).jpg](https://commons.wikimedia.org/wiki/File:Logic_Board_of_MacBook_Pro_Laptop_(Motherboard)_(17304506139).jpg) - CC BY 2.0 - Tony Webster - reference: a laptop board: designators, 0402 parts, connectors at the board edge, chip markings (generic text only)
- [Labyrinthine circuit board lines - Flickr - quapan.jpg](https://commons.wikimedia.org/wiki/File:Labyrinthine_circuit_board_lines_-_Flickr_-_quapan.jpg) - CC BY 2.0 - quapan - reference: green solder mask with lighter traces, vias, white silkscreen

### Draw it like this

A green I/O board (solder mask a shade darker than its traces, FR4 edge in tan) inside the laptop base: white silkscreen designators (J1, U7, Y1, D5, F1, FB1, C14, C15, C21, C22, C31-C35, R9, TP1-TP3, H1, "IO-BRD REV B", "94V-0"), gold ENIG pads, tented vias with gold rings, a row of stitching vias along two edges, hatched ground pours, a plated mounting hole, 0402 passives with metal end caps, a polyfuse (F1) and a ferrite (FB1) on VBUS, AC-coupling capacitors (C21, C22) on the transmit pair (a real USB 3.0 design detail), an ESD array (D5), a 24.000 MHz crystal (Y1), length-matched differential pairs with a serpentine. Generic part markings only.

## USB host controller (QFN)

### Images

- [Logic Board of MacBook Pro Laptop (Motherboard) (17304506139).jpg](https://commons.wikimedia.org/wiki/File:Logic_Board_of_MacBook_Pro_Laptop_(Motherboard)_(17304506139).jpg) - CC BY 2.0 - Tony Webster - reference: a laptop board: designators, 0402 parts, connectors at the board edge, chip markings (generic text only)

### Draw it like this

A generic 48-pin QFN package: black epoxy top with a faint gradient, pin-1 dot, twelve silver pads per side, laser marking "USB3 HOST / 2547 QFN48 / A1 TW" (made-up, no maker), a silkscreen outline and "U7"; decoupling capacitors round it.

## USB 3.0 cable cross-section

### Images

- [USB 3.0 Specification, Rev 1.0, 5.4.1 (cable construction) and Table 5-7 (wire colours)](https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf) - USB-IF specification, read only - USB Implementers Forum - reference (main): one UTP pair (D+ green, D- white), two shielded differential pairs (SDP1 blue/yellow, SDP2 purple/orange) each with a drain wire, power red, ground black, braid, jacket
- No CC0 / CC BY / PD photo of a USB 3.0 cable section was found this session (Commons rate-limited; the to-scale drawings are BY-SA): drawn from the spec text and table only.

### Draw it like this

A magnified cut end in a ring (a loupe): black jacket, a ring of braid strands (alternating light and dark dots), cream filler threads, the two shielded pairs each in a foil wrap (bright edge) with a bare stranded drain wire against the foil, the red and black power wires and the white/green UTP pair. Every conductor shows insulation with a highlight, a copper core and seven strands. The drain wires glow on "drain", the foils on "shields", the pairs in orange/violet on the speed line.

## USB 3.0 plug

### Images

- [USB Type-A plug B&W.svg](https://commons.wikimedia.org/wiki/File:USB_Type-A_plug_B%26W.svg) - public domain - Inductiveload - reference: Type-A shell, latch windows, overmould proportions
- [USB-IF Compliance Update 78](https://compliance.usb.org/index.asp?Format=Standard&UpdateFile=USB3) - USB-IF, read only - reference: the blue insert of a USB 3.0 Standard-A plug

### Draw it like this

Lying on the desk seen from above: steel shell with two latch windows and the blue insert showing at the tip, a black overmould with grip ribs and a strain relief, the round black cable running toward the camera with a soft shadow. No logo or trident.

## USB 2.0 plug

### Images

- [USB Type-A plug B&W.svg](https://commons.wikimedia.org/wiki/File:USB_Type-A_plug_B%26W.svg) - public domain - Inductiveload - reference (main): Type-A plug shape, four contacts at the tip
- [USB 3.0 Specification, Rev 1.0, 5.2.1.1 / 5.3.1.1 (backward compatibility of the Standard-A connector)](https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf) - USB-IF specification, read only - reference: a USB 2.0 plug mates with pins 1-4 only

### Draw it like this

In the cutaway, from the side: steel shell top and bottom, a black insert, four gold contacts near its tip, a dark overmould labelled "USB 2.0 plug" (our label).

## Cutaway: USB 2.0 plug in a USB 3.0 receptacle

### Images

- [USB 3.0 Specification, Rev 1.0, 5.3.1.1 (two-tier contact system) and 5.2.1.1](https://vyvoj.hw.cz/files/usb_3_0_11132008-final.pdf) - USB-IF specification, read only - USB Implementers Forum - reference (main): the USB 2.0 springs sit deeper in, the SuperSpeed blades near the opening; a USB 2.0 plug never reaches the blades

### Draw it like this

A dark card titled "CUTAWAY · SIDE VIEW", "Not to scale": the laptop wall, the receptacle shell (top and bottom), the blue tongue fixed at the back, a spring contact (pins 1-4) at the back and a flat blade row (pins 5-9) near the opening on the tongue's underside. The old plug slides in from the right; its contacts meet the spring (a warm flash), and a red dashed marker under the front row reads "no contact".

## Pantone 300 C swatch card

### Images

- [USB-IF Compliance Update 78](https://compliance.usb.org/index.asp?Format=Standard&UpdateFile=USB3) - USB-IF, read only - reference: "Blue (Pantone 300C)"
- [Clemson University colour guidelines (Pantone 300 C = #005EB8)](https://media.clemson.edu/university_relations/brand/colors-2020-branding-guidelines.pdf) - read only - reference: the screen hex for Pantone 300 C
- No image used: a plain colour chip needs none; the hex comes from the Clemson guidelines above.

### Draw it like this

A plain colour chip standing on the desk: the top two thirds #005EB8, a white foot with "300 C" in bold and "#005EB8" in mono. No Pantone logo or trademark styling.

## USB-IF compliance update page (typeset)

### Images

- [USB-IF Compliance Update 78, "Blue Pantone (color) in USB 3.0 Connectors"](https://compliance.usb.org/index.asp?Format=Standard&UpdateFile=USB3) - USB-IF, read only - reference (main): the quoted text (title, "Mandate: Informational", "Effective Date: June, 2011", "Section 5.3.1.3 of the USB 3.0 Specification defines Blue (Pantone 300C) as a recommended color for USB 3.0 A-connectors.")

### Draw it like this

Our own typeset of the page's few lines on a warm paper card (serif, dark red title, our layout, not a screenshot), the address "compliance.usb.org · Update 78" in small grey at the top, a yellow highlighter on "recommended" and then on "Informational", and a tag "Typeset from compliance.usb.org". No USB-IF logo.

## Charging ports (yellow / red inserts)

### Images

- [Extron white paper, 2017 (USB charging port colours)](https://www.chariotgroup.com/wp-content/uploads/2021/01/usb_white_paper_Extron.pdf) - read only - reference: yellow or red inserts used by makers for always-on / sleep-and-charge ports (a convention, not a USB-IF rule)
- [Lenovo ThinkPad T14 user guide (Always On USB connector)](https://download.lenovo.com/pccbbs/mobiles_pdf/t14_t15_p14s_p15s_ug_en.pdf) - read only - reference: a charging icon beside a powered USB-A port
- [Lenovo Legion Y7000P Eclipse Gray Laptop.jpg](https://commons.wikimedia.org/wiki/File:Lenovo_Legion_Y7000P_Eclipse_Gray_Laptop.jpg) - CC0 - HuangWending18072009 - reference: chassis proportions, deck, side ports along the base; the brand is NOT drawn

### Draw it like this

Two USB-A ports on the same panel with a yellow and a red insert, each with a small battery-and-bolt icon beside it; they glow on "Yellow or red". Tag: "A maker convention, not a USB rule".

## Phone lying on a desk

### Images

- [Glass-smartphone-table-2.jpg](https://commons.wikimedia.org/wiki/File:Glass-smartphone-table-2.jpg) - CC0 - MartinThoma - reference: a phone lying flat on a table, bezel, shadow

### Draw it like this

A generic black phone lying face up on the walnut desk, a soft shadow, a cable from the yellow port: our own lock screen (the time, the date, a battery with a bolt, "Charging · 41%" counting up to 78%). No maker, no brand UI.

## Sleep LED

### Images

- [Lenovo ThinkPad T14 user guide (status indicators)](https://download.lenovo.com/pccbbs/mobiles_pdf/t14_t15_p14s_p15s_ug_en.pdf) - read only - reference: a small LED beside a moon icon on the side of a laptop

### Draw it like this

A small warm-white LED on the side panel under a crescent-moon icon; it comes on with a soft bloom on "asleep".

## Walnut desk

### Images

- [MSI Gaming Laptop on wood floor.jpg](https://commons.wikimedia.org/wiki/File:MSI_Gaming_Laptop_on_wood_floor.jpg) - CC0 - Kurt Kaiser - reference: the wood floor: grain direction, warm brown, sheen under a key light

### Draw it like this

A dark walnut top: long straight grain along the panel, darker flecks and lighter streaks (fractal noise squashed along the grain), a warm key-light pool, a contact shadow under the laptop. Cut to the camera's neighbourhood (rules: never geometry behind the eye).

## Phone (Unspool CTA)

### Images

- [Glass-smartphone-table-2.jpg](https://commons.wikimedia.org/wiki/File:Glass-smartphone-table-2.jpg) - CC0 - MartinThoma - reference: phone front, bezel
- [Smartphone Use.jpg](https://commons.wikimedia.org/wiki/File:Smartphone_Use.jpg) - CC0 - Océanos y dados - reference: phone held upright

### Draw it like this

The house CTA phone (remotion/scenes/Desk.tsx PhoneScreen), unchanged apart from new screens: a camera viewfinder over a notes page (the snap), then a reel whose art is a blue USB 3.0 port face on with its five front blades lighting and orange/violet data dots running both ways (`reel.art: "usb"`), then the quiz "Why does a USB 2.0 plug run slow in a blue port?"; the snapped notes carry a hand sketch of a port with the front row circled (`sketch: "usb"`). "unspool.cc" in lime in the app header.

## Notes page (CTA photo)

### Images

- [Written in moleskine.JPG](https://commons.wikimedia.org/wiki/File:Written_in_moleskine.JPG) - public domain - Homonihilis - reference: handwriting on a ruled page
- [Pen-writing-notes-studying.jpg](https://commons.wikimedia.org/wiki/File:Pen-writing-notes-studying.jpg) - CC0 - Tookapic (Pexels) - reference: ruled notebook page, blue ink

### Draw it like this

A cream ruled page with a red margin line and our own handwritten notes in blue ink (Caveat font): "New server = found / in minutes. Keys, / default deny, no .env", with a tiny sketch of a server, a brick wall and a key. No name on the page.

## Hand (generic 3D model)

Owner decision 2026-12-13: generic, made-up 3D hands may hold or plug the cable and stick, as the reference reel does. Nobody's likeness is used.

### Images

- [Gray219.png, "Bones of the left hand. Volar surface." (Gray's Anatomy, 1918, plate 219, H. V. Carter)](https://commons.wikimedia.org/wiki/File:Gray219.png) - public domain (licence read on the file page 2026-12-13) - reference: the bone lengths of the phalanges and metacarpals, used for the finger segment ratios. Not shown, not committed.

### Draw it like this

- A palm-down right hand gripping the plug's overmould. The thumb sits on the side nearest the port; index to little finger curl under it, each finger a tapered three-segment chain with knuckle creases and a glossy nail. Skin is a warm mid tone with sheen. There is a dark knit sleeve with a ribbed cuff, and no rings, watch or tattoos.
- Only in the hook and the closing question. It never covers the blue port, and it pulls out of frame before the camera dives into the port.

## Spool (house mascot)

### Images

- [Spool, our own character (remotion/lib/Mascot.tsx)](remotion/lib/Mascot.tsx) - original house art - Unspool - no outside image

### Draw it like this

The house mascot, unchanged; it acts each line with the existing poses (point, open-palm, shrug, hold with stopwatch, think, facepalm, thumbs-up, stop).
