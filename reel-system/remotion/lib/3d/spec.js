// Dimensions of the reusable 3D parts (lib/3d/parts.js), in millimetres. Pure data: imported by the three.js page AND by
// Remotion (Layer3D.tsx projects label anchors from these), so keep it free of three.js and the DOM.
// Axes: y up, the desk top at y = 0. A part's "front" faces +z (toward the default camera).
//
// USB Standard-A receptacle (USB 2.0 spec 6.5 / USB 3.0 spec 5.3.1.1, 5.2.1.1): the shell opening is 12.5 x 5.12 mm;
// the plastic tongue sits in the upper half of the opening, contacts on its UNDERSIDE (the plug's contacts face up).
// Two tiers: the four USB 2.0 spring contacts sit further in (toward the back), the five SuperSpeed contacts toward
// the opening. USB 2.0 contact centres at x = -3.5, -1.0, +1.0, +3.5 mm seen from the front (pin 1 on the left).
// SuperSpeed contacts: five, spread evenly over the same 8 mm (our reading of the spec's front view; order seen from
// the front, left to right: 9 8 7 6 5). Depths measured from the opening plane (z = 0) inward (-z).
export const USBA = {
  open: { w: 12.5, h: 5.12 },          // shell inner opening
  sheet: 0.3,                           // shell steel thickness
  depth: 13.9,                          // shell length behind the opening
  tongue: { w: 11.0, t: 1.84, y: 1.0, front: -0.9, back: -13.6 }, // y = tongue centre above the opening's centre line (upper half)
  usb2X: { 1: -3.5, 2: -1.0, 3: 1.0, 4: 3.5 },
  ssX: { 9: -4.0, 8: -2.0, 7: 0, 6: 2.0, 5: 4.0 },
  usb2Z: [-9.6, -5.0],                  // spring contacts: from the tongue's back half toward the middle (bump near -5.6)
  ssZ: [-4.4, -1.4],                    // SuperSpeed contacts: flat, near the opening
  usb2W: 1.0, ssW: 0.75,
  tabs: [-3.6, 3.6],                    // retention tabs (top and bottom walls)
  plug: { w: 12.0, h: 4.5, len: 12.0, insertH: 1.45 },   // insert top at y = -0.5: its contacts meet the springs' bumps
};
export const PIN_NAME = { 1: "VBUS", 2: "D-", 3: "D+", 4: "GND", 5: "SSRX-", 6: "SSRX+", 7: "GND_DRAIN", 8: "SSTX-", 9: "SSTX+" };

// USB 3.0 cable (USB 3.0 spec 5.4, Table 5-? wire colours): PWR red, UTP D- white / D+ green, GND_PWRrt black,
// SDP1 (SSRX) blue/yellow with its drain wire in a foil, SDP2 (SSTX) purple/orange with its drain wire in a foil, braid,
// jacket. Positions in mm inside a 4.6 mm jacket (our layout of the spec's cross-section).
export const CABLE = {
  od: 4.6, jacket: 0.55, braid: 0.25,
  wires: [
    { id: "vbus", x: -1.15, y: -0.95, d: 0.95, col: "#D43A35", core: 0.55 },
    { id: "gnd", x: 1.2, y: -0.9, d: 0.95, col: "#16171A", core: 0.55 },
    { id: "dm", x: -0.25, y: -1.45, d: 0.62, col: "#ECEBE6", core: 0.3 },
    { id: "dp", x: 0.42, y: -1.42, d: 0.62, col: "#2E9E57", core: 0.3 },
  ],
  pairs: [
    { id: "rx", x: -0.85, y: 0.65, foil: 1.55, a: { id: "rxn", col: "#2F62D8" }, b: { id: "rxp", col: "#E8C530" }, d: 0.62, core: 0.3 },
    { id: "tx", x: 0.95, y: 0.6, foil: 1.55, a: { id: "txn", col: "#7B4CC4" }, b: { id: "txp", col: "#EE8A2C" }, d: 0.62, core: 0.3 },
  ],
};

// A generic laptop base seen from its left side (no maker): the side panel is the plane z = 0 of the base, the base runs
// back to z = -depth; x along the panel; feet lift it 1.4 mm. Port centres along the panel (x) and height (y).
export const LAPTOP = {
  len: 236, depth: 320, h: 15.6, feet: 1.4, lid: 6.2,
  ports: { hdmi: -86, usb2: -60, usb3: -38, usbc: -18, jack: -3, vents: [10, 34], yellow: 52, red: 72, led: 90 },
  portY: 8.6,                         // centre height of the USB-A openings above the desk
};
