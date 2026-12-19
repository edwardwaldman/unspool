# Research: how touchscreens work

Written by Claude Code in this session (standing in for the research stage, which needs ANTHROPIC_API_KEY). Every fact below was read on the source page itself (fetched with the Exa reader, or quoted in search highlights from the page), not taken from memory. Owner request: "Recreate this too" (owner reference #6, an 85 s animated explainer of how a phone touchscreen works). House rule: the reference sets only the quality bar, the shot types and the pacing. Script, wording, structure, art, Spool and the voice here are our own; nothing is copied or traced, and the reference video is not in the repo.

subjects: smartphone; fingertip; ballpoint pen; knitted wool glove; touchscreen glove conductive thread; touch screen layers cross section; ITO electrode diamond pattern; water drop on glass; capacitive sensing field lines diagram; heat map

## 1. Under the glass: a see-through grid of rows and columns (projected capacitance, ITO)
- Microchip TB3064, "mTouch Projected Capacitive Touch Screen Sensing Theory of Operation" (Todd O'Connor, 2010): a projected capacitive sensor is "Two layers, each having a multitude of conductive electrodes arranged parallel to each other ... oriented with their electrodes orthogonal to each other." "The electrodes ... are often made of Indium Tin Oxide (ITO) for its transparent and conductive properties." "A common pattern for the electrodes is a series of diamonds interconnected with narrow 'neck' sections." https://ww1.microchip.com/downloads/en/DeviceDoc/93064A.pdf
- Institute of Physics, "Touchscreen": "The screen is made of glass, an insulating material ... The surface of the screen is therefore coated with a thin layer of an electrically conducting material such as indium tin oxide. This is chosen because it is transparent." https://www.iop.org/explore-physics/physics-around-you/technology-our-lives/touchscreen
  - Spoken: "a see-through grid of wires" (the electrodes are transparent conductive ITO lines; "wires" is the plain word).

## 2. A small charge at every crossing, measured over and over
- TB3064: "A node is defined as the intersection of any single top sensor layer electrode with any single bottom layer electrode." "A transmitter electrode on the sensor's top layer is driven with voltage pulses ... The transmitter pulses inject current into the receiver electrode's capacitance, through the mutual capacitance between the transmitter and receiver electrodes." Every node is measured and compared with a no-touch baseline ("Normalized = Raw - Baseline").
- Microchip, mXT640UD maXTouch touchscreen controller datasheet: "All nodes are scanned in sequence by the device ... the intersections between the next drive line and all the receive lines are scanned, and so on, until all X and Y combinations have been measured." "Scan Speed - Typical report rate for 10 touches 100 Hz (subject to configuration)." https://www.microchip.com/content/dam/mchp/documents/HMID/ProductDocuments/DataSheets/mXT640UD_Touchscreen_Controller_Product_Datasheet.pdf
- Microchip mXT1066T2 datasheet: "Up to 250 Hz reporting rate for one finger ... Typical report rate for 16 touches 100 Hz". https://www.microchip.com/content/dam/mchp/documents/OTH/ProductDocuments/DataSheets/mXT1066T2%20Touchscreen%20Controller%20Product%20Datasheet.pdf
  - Spoken: "about a hundred times a second" (typical report rate on two real controllers; some run faster).

## 3. A fingertip steals some of the charge, so the reading at nearby crossings drops
- TB3064: "A finger touch near the node (intersection) of the receiver and transmitter electrodes provides a capacitively coupled ground path, which shunts away some of the transmitter pulse injected current." Its example table: a node reads 11000 counts with no touch and 10850 with a touch (delta 150).
- Texas Instruments, CapTIvate Technology Guide, "Capacitive Sensing Basics": "When a user touches an area on the panel where a Tx meets an Rx, the mutual capacitance between those Tx and Rx electrodes is reduced ... Users are coupled to earth ground, and the human body is a conductor. Placing a finger in between two mutual capacitance electrodes has roughly the same effect as placing ground between them." https://software-dl.ti.com/msp430/msp430_public_sw/mcu/msp430/MSP430Ware/3_70_00_05/exports/MSP430Ware_3_70_00_05/captivate/docs/users_guide/html/ch_basics.html
- MIT School of Engineering, "How do touch-sensitive screens work?" (Neil Gershenfeld): "Human beings are good conductors." https://engineering.mit.edu/ask-an-engineer/how-do-touch-sensitive-screens-work
  - Spoken: "Your skin conducts. Near a crossing, it steals some charge, and the reading dips."
  - On screen the node value is shown as 100 at rest dipping to the 60s-80s under the finger: **illustrative** normalised values (the footnote says "Values illustrative"), shaped like TB3064's example (a drop of a few percent at one node becomes a clear dip only after baseline subtraction; our scale exaggerates it for reading).

## 4. How small the change is
- TI CapTIvate guide (above): "Typical changes in mutual capacitance due to a touch are small - usually less than 1pF." And in its summary: a typical touch "removes less than 1pF of mutual capacitance."
- TB3064, Table 1 "Typical parasitic and touch capacitance": "Strong Electrode Touch 0.5 to 1.0 pF", "Weak Electrode Touch 0.05 pF" (example values).
  - Spoken: "Less than one picofarad." On screen: "< 1 pF" with the source "TI CapTIvate guide".

## 5. Finding the touch point, and multi-touch
- TB3064, "Interpolation Method": "Determine the course touch position by identifying the electrode with the peak measured signal. Determine the fine touch position by calculating a ratio of the measured signal strength for the two electrodes that are adjacent to the identified peak electrode." -> the phone takes the centre of the dip, finer than the grid spacing.
- TB3064: "Measurements based on mutual capacitance enable position tracking of multiple simultaneous touch events ... by performing mutual capacitance measurements at receiver/transmitter nodes (intersections)." mXT640UD datasheet: "Multiple touch support with up to 16 concurrent touches tracked in real time."
  - Spoken: "Each crossing is read on its own, so two fingers can pinch."

## 6. Plastic and wool don't conduct; touchscreen gloves carry metal thread
- Institute of Physics (above): "If you are wearing gloves the screen won't respond because the material of gloves is an insulator. That's why special gloves are sold which have electrically conducting fingertips."
- Pikes Peak Library District, "Take and Make: Touchscreen Gloves": "gloves are made of cloth, which acts like an insulator ... Touchscreen gloves get around this by using conductive thread. Conductive thread has threads of metal (stainless steel, in this case) or a metal coating that allows it to conduct electricity." https://ppld.librarymarket.com/sites/default/files/2021-11/Touchscreen%20Gloves%20Take%20and%20Make.pdf
- Ocular Touch white paper, "Designing Touch Panels to Work with Gloves" (Tony Gray): coupling depends on dielectric and distance; a cotton winter glove measured about 45% of a bare finger's signal, a leather work glove about 0% (one panel, one controller); one touchscreen glove "has silver threads throughout the entire glove." http://www.ocular.robertcardwell.com/library/papers/designing_for_gloves.pdf
- A plain plastic pen: plastic is an insulator, so it does not give the ground path a finger gives (TI guide: the finger works because "the human body is a conductor"; the IOP page: insulators don't respond).
  - Spoken: "Plastic and wool don't conduct. Nothing dips." and "Touchscreen gloves hide metal thread in the fingertips." (Simplified: a thick glove also adds distance; thin gloves can partly work. We say only that wool doesn't conduct.)

## 7. Water conducts too: ghost taps
- Microchip (Atmel) AVR3002, "Moisture Tolerant QTouch Design": "water is usually contaminated by dissolved ionic molecules which allow strong electrical conduction. A conductive water film acts very much like a human finger to cause a false detection." https://ww1.microchip.com/downloads/aemDocuments/documents/OTH/ApplicationNotes/ApplicationNotes/doc42017.pdf
- Erik Anderson (Cypress), "The basics of waterproofing capacitive touchscreens", EE Times (2012): "Impure water, such as tap water or coffee, is also conductive and this causes error in the capacitive measurement ... this may cause the capacitance to change enough to look like a light finger touch to the sensing circuit and cause false touches." https://www.eetimes.com/the-basics-of-waterproofing-capacitive-touchscreens/
- Atmel blog (2014): a "ghost touch" is "when the touchscreen automatically triggers a false touch without the presence of a finger contact". https://atmelcorporation.wordpress.com/2014/08/01/does-your-smartphones-touchscreen-support-moisture-touch/
  - Spoken: "And water conducts, so raindrops can fake a tap." (Phones' controllers fight this with water compensation; "can" keeps the claim honest.)

## Numbers used on screen
| On screen | Value | Source | Kind |
|---|---|---|---|
| "< 1 pF" | less than one picofarad per touch | TI CapTIvate guide; TB3064 table 1 | sourced |
| "~100x / s" | about 100 scans a second | Microchip mXT640UD, mXT1066T2 datasheets (typical report rate) | sourced |
| node values 100 -> 62..94 | normalised readings | none | **illustrative** ("Values illustrative") |
| 16 touches | up to 16 at once (one controller) | mXT640UD datasheet | sourced (not spoken) |
