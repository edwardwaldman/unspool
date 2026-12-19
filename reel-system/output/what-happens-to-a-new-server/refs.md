# References: what happens to a new server

Owner rule (2026-12-13): every element on screen has a reference image recorded here (element -> image URL, licence). Everything in the frames is drawn and animated in code (remotion/lib/studio/server.tsx) from these references ("extremely realistic, animated, no photos in frames"). No photo, no traced shape and nothing from the owner's reference reel is used; that reel only set the quality bar, the shot types and the pacing and is not in the repo. Licences accepted: CC0, CC BY, public domain (each one read on its Commons file page on 2026-12-13). No real logo, no real brand's hardware or UI, no real person appears: the server, the terminal, the folders and the container are generic. Every IP on screen is from the documentation ranges (192.0.2.x, 198.51.100.x, 203.0.113.x) and every domain is example.com / .net / .org.

### Search log

- The pipeline refs stage (Commons api.php + Openverse) ran first; both answered HTTP 429 for most requests this session, so after one subject it was stopped and its downloads deleted (nothing kept).
- The file pages below were then found by web search and their Commons file pages read directly (licence, author, description). User-Agent for the automated requests: `reel-system/1.0 (reference image research)`.
- BY-SA, GFDL and GPL files were skipped (owner rule: CC0, CC BY or PD only). That ruled out most stopwatch photos, the Hilbert curve orders 1-6 diagram and every terminal screenshot (GNOME Terminal screenshots are GPL). The terminal window, the certificate log and the .env file are therefore drawn from the documents listed in research.md, read only, with nothing copied (the rule the one-chip and touchscreen reels used for technical elements).

## Rack server (2U, generic)

### Images

- [FSC Primergy RX100.JPG](https://commons.wikimedia.org/wiki/File:FSC_Primergy_RX100.JPG) - public domain - Mixabest - reference (main): a 1U rackmount server, front panel with drive bays, vents, status LEDs
- [Front of server racks at NERSC.jpg](https://commons.wikimedia.org/wiki/File:Front_of_server_racks_at_NERSC.jpg) - CC0 - Derrick Coetzee - reference: brushed-steel fronts, rows of drive caddies with green LEDs, label tags
- [1U rack mount server cooling system fan heat-sink.jpg](https://commons.wikimedia.org/wiki/File:1U_rack_mount_server_cooling_system_fan_heat-sink.jpg) - CC0 - Tobias Maier - reference: lid proportions, vent slots

### Draw it like this

A generic grey 2U box (no maker, no logo) lying on a dark floor: brushed-steel lid with a vent grille and a white asset label ("srv-01 / 192.0.2.74", a documentation address), dark front panel with eight drive caddies (each with a small green LED), a power LED and a row of five network sockets on the right. Soft contact shadow, faint floor reflection of the front panel.

## Globe (night-side Earth, server pin, arcs)

### Images

- [Natural Earth 1:110m land (ne_110m_land)](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) - public domain (Natural Earth terms of use: "All versions of Natural Earth raster + vector map data found on this website are in the public domain") - Natural Earth - data (main): the land outlines, fetched as GeoJSON from [github.com/nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector) and baked into remotion/lib/studio/earth-data.ts
- [Natural Earth 1:110m populated places (ne_110m_populated_places_simple)](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-populated-places/) - public domain - Natural Earth - data: the brighter city lights
- [The Earth at night, NASA Earth Observatory "Night Lights 2012"](https://earthobservatory.nasa.gov/features/NightLights) - public domain (NASA) - NASA Earth Observatory / NOAA - reference only (not drawn from): warm city-light colour, dark ocean, clusters along coasts

### Draw it like this

An orthographic night-side globe in screen space: dark blue-black ocean with a soft highlight up-left, faint pale-blue land outlines, warm city-light speckles (Natural Earth places plus our own seeded points kept only on land), a thin blue atmosphere rim and a slow eastward drift. Our server is a white pin with a ring on "eu-west" (a generic region, placed near Dublin) labelled "192.0.2.74 / srv-01 · eu-west" (documentation IP, no company name or logo). Red (#FF6B6B, the reel's attack colour) great-circle arcs, raised in the middle with bloom, fly in from scattered seeded points: a few, then a flood; the pin flashes on each arrival. Small "ILLUSTRATION" under the globe: the arcs are not real origins or counts. The camera reaches it by pulling out from the server (globe radius tied to the camera scale), and dives back to the stopwatch for "52".

## Network ports (RJ45 sockets)

### Images

- [Ethernet switch Atlantis A02-F5P 5 ports frontend.jpg](https://commons.wikimedia.org/wiki/File:Ethernet_switch_Atlantis_A02-F5P_5_ports_frontend.jpg) - public domain - Sub - reference: five RJ45 sockets in a row, gold contact pins at the top, link LEDs above
- [Ethernet switch Atlantis A02-F5P 5 ports backend detail.jpg](https://commons.wikimedia.org/wiki/File:Ethernet_switch_Atlantis_A02-F5P_5_ports_backend_detail.jpg) - public domain - Sub - reference: socket opening shape (wider at the top, latch notch at the bottom)
- [4 port netgear ethernet hub.jpg](https://commons.wikimedia.org/wiki/File:4_port_netgear_ethernet_hub.jpg) - public domain - Plugwash - reference: socket spacing; the brand on it is NOT drawn

### Draw it like this

Five RJ45 sockets with the latch notch at the bottom and eight gold pins at the top, each labelled under it with its port number and service (22 SSH, 80 HTTP, 443 HTTPS, 2375 DOCKER API, 8080 APP). State is a coloured rim and LED: green open, red under attack, blue published by Docker, grey cap when closed. Ports are a teaching device: a real server's ports are software, not sockets.

## Stopwatch

### Images

- [Stoppuhr.jpg](https://commons.wikimedia.org/wiki/File:Stoppuhr.jpg) - public domain - Ulfbastel - reference (main): round steel case, crown with start button at the top, side button, white dial with 60-second scale
- [US Navy 030506-N-5862D-128 (stopwatch in a fitness test)](https://commons.wikimedia.org/wiki/File:US_Navy_030506-N-5862D-128_An_instructor_in_the_Freedom_Hall_athletic_complex_uses_a_stopwatch_while_recruits_run_a_1.5-mile_track_during_a_Physical_Fitness_Test_(PFT).jpg) - public domain (US Navy) - US Navy - reference: stopwatch held in use, scale in the hand; the person is NOT drawn

### Draw it like this

A standing analog stopwatch: polished steel bezel, crown and start button on top, a second button at 1 o'clock, white dial with minute ticks and 10/20/30/40/50/60, a red sweep hand and a small green digital window (0:52.0). It runs from zero in the hook and stops at 52 on "52".

## Terminal window (generic)

### Images

- [OpenSSH CLI.png](https://commons.wikimedia.org/wiki/File:OpenSSH_CLI.png) - BSD-licensed software screenshot, read only (not an accepted licence, not copied) - Anthony5429 - reference: a terminal window with an SSH session, monospace lines
- [Ubuntu Server docs: OpenSSH server](https://documentation.ubuntu.com/server/how-to/security/openssh-server/) - documentation, read only - reference: the sshd log and key-login wording
- [Ubuntu Server docs: firewalls (ufw)](https://documentation.ubuntu.com/server/how-to/security/firewalls/) - documentation, read only - reference: `ufw default deny incoming`, `ufw allow` syntax

### Draw it like this

Our own generic window: dark body, three grey dots (not macOS colours), title "srv-01 · /var/log/auth.log", monospace lines. Failed-password lines in soft red with invented user names and documentation IPs only; later the harmless fixes in lime: `ssh-keygen -t ed25519`, "Permission denied (publickey)", `sudo ufw default deny incoming`, `sudo ufw allow 22 && sudo ufw allow 443`, `nmap 192.0.2.74` showing 22 and 443 open. No real exploit command.

## IPv4 address map (Hilbert order)

### Images

- [Hilbert curve 1.svg](https://commons.wikimedia.org/wiki/File:Hilbert_curve_1.svg) - public domain - Geoff Richards (Qef) - reference: the first-order Hilbert path (and its linked orders 2 and 3, same author and licence)
- [RFC 791 (Internet Protocol)](https://www.rfc-editor.org/rfc/rfc791) - standard, read only - reference: 32-bit addresses, so 2^32 = 4,294,967,296

### Draw it like this

A flat 64 x 64 grid of blocks on the floor (each block stands for a slice of the address space), ordered along a Hilbert curve so neighbouring addresses sit together; our own server is one lit dot near the centre. On "sweeps" the scan front runs along the Hilbert order, blocks glow amber then settle dim red. Not to scale: the real space has 4.3 billion addresses.

## Certificate Transparency log

### Images

- [RFC 6962 (Certificate Transparency)](https://www.rfc-editor.org/rfc/rfc6962) - standard, read only - reference: an append-only public log of certificates, each entry with an index
- [crt.sh](https://crt.sh/) - public search page, read only - reference: rows of entry IDs and domain names

### Draw it like this

A tall standing panel of rows: an entry number on the left (412,903,8xx) and a domain on the right, all example.net / example.org subdomains; on "log" a new row "example.com" slides in at the bottom marked NEW, and on "Bots" red scan lines read down the panel. No real log operator's name or UI.

## TLS certificate and padlock

### Images

- [Padlock.svg](https://commons.wikimedia.org/wiki/File:Padlock.svg) - CC0 (Open Clip Art Library) - AJ Ashton - reference: closed padlock shape, shackle proportions
- [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962) - standard, read only - reference: what a certificate entry contains (the domain name)

### Draw it like this

A small card with a padlock, "example.com" and a few grey lines, flying from the server into the log on "certificate". Generic, no certificate authority name.

## File folder

### Images

- [Generic Folder.png](https://commons.wikimedia.org/wiki/File:Generic_Folder.png) - CC0 - The People's Internet - reference: folder silhouette with a tab

### Draw it like this

Two standing folder cards with a tab: "/var/www/html" tagged SERVED in red (index.html, app.js, and the .env row while it is there) and "/home/app" tagged PRIVATE in green (config/, and .env after it moves). The .env row slides from the web folder to the private one on "Keep".

## .env file

### Images

- [SANS ISC diary 29806](https://isc.sans.edu/diary/29806) - article, read only - reference: `/.env` among the most requested paths
- [CISA AA24-016A (Androxgh0st)](https://www.cisa.gov/sites/default/files/2024-01/aa24-016a-known-indicators-of-compromise-associated-with-adroxgh0st-malware%5F0.pdf) - government advisory (US Gov, public domain), read only - reference: bots requesting .env files to take credentials

### Draw it like this

A card titled ".env" with KEY=value rows: DB_HOST=localhost, DB_PASSWORD, API_KEY and MAIL_PASS, every secret shown only as bullets (no real-looking secret). The password and key rows light orange on "passwords" and "keys". Below it an access.log line: `203.0.113.9 "GET /.env HTTP/1.1" 200`, later 404 once the file has moved.

## Shipping container

### Images

- [CAI container.jpg](https://commons.wikimedia.org/wiki/File:CAI_container.jpg) - CC0 - Wikideas1 - reference: 40 ft container side, vertical corrugation, corner castings
- [Textainer container.jpeg](https://commons.wikimedia.org/wiki/File:Textainer_container.jpeg) - CC0 - Kcida10 - reference: proportions, door end; the company marking is NOT drawn

### Draw it like this

A small blue corrugated box sitting on the server lid (the common picture for a Docker container), ribs drawn as light/dark stripes, a white ":2375" stencil only. No Docker logo, no company marking. It lifts on "Docker" and miners' coins rise above it on "miners".

## Gold coin

### Images

- [1852 gold dollar obverse.jpg](https://commons.wikimedia.org/wiki/File:1852_gold_dollar_obverse.jpg) - public domain (US coin; photo released per VRT ticket on the file page) - Lost Dutchman Rare Coins (photo) - reference: gold colour, reeded rim, raised rim edge

### Draw it like this

A generic gold coin seen edge-on and face-on as it spins: raised rim, warm gradient, a simple pickaxe engraved in the middle (stands for mining). No real currency, no crypto logo.

## Firewall brick wall

### Images

- [Red-brick-wall-texture-1.jpg](https://commons.wikimedia.org/wiki/File:Red-brick-wall-texture-1.jpg) - CC0 - MartinThoma - reference: running bond, brick size and colour variation
- [Red brick texture house wall.jpg](https://commons.wikimedia.org/wiki/File:Red_brick_texture_house_wall.jpg) - public domain - Titus Tscharntke - reference: mortar line colour

### Draw it like this

A low wall standing in front of the ports, running bond, bricks varied in red-brown, glowing mortar lines. Translucent while UFW filters (packets bounce off it with a flash), opaque on "Deny", clear again on "Open" so the capped ports show.

## Pipe (nat route)

### Images

- [Docker docs: packet filtering and firewalls ("Docker and ufw")](https://docs.docker.com/engine/network/packet-filtering-firewalls/) - documentation, read only - reference: published ports are routed in the nat table, before ufw's INPUT rules
- [ufw-docker README](https://github.com/chaifeng/ufw-docker) - project page, read only - reference: published ports reachable from outside despite `ufw deny`

### Draw it like this

A lit blue tube along the floor from the bottom right, around the end of the wall, into port 8080, with packets flowing inside and a "nat 8080" tag. A teaching picture of the route, not a real pipe.

## Key

### Images

- [Photo of a key.jpg](https://commons.wikimedia.org/wiki/File:Photo_of_a_key.jpg) - CC0 - Mikael Häggström - reference: bow with a hole, shank, bit with cuts

### Draw it like this

A pale steel key with a round bow, long shank and cut bit, tag "id_ed25519" on a green label; it slides into port 22 on "SSH" and the port turns green with a check.

## Phone (Unspool CTA)

### Images

- [Glass-smartphone-table-2.jpg](https://commons.wikimedia.org/wiki/File:Glass-smartphone-table-2.jpg) - CC0 - MartinThoma - reference: phone front, bezel
- [Smartphone Use.jpg](https://commons.wikimedia.org/wiki/File:Smartphone_Use.jpg) - CC0 - Océanos y dados - reference: phone held upright

### Draw it like this

The house CTA phone (remotion/scenes/Desk.tsx PhoneScreen), unchanged apart from new screens: a camera viewfinder over a notes page (the snap), then a reel whose art is a mini server behind a brick firewall with packets bouncing, then the quiz "Why can a Docker port skip UFW?". "unspool.cc" in lime in the app header.

## Notes page (CTA photo)

### Images

- [Written in moleskine.JPG](https://commons.wikimedia.org/wiki/File:Written_in_moleskine.JPG) - public domain - Homonihilis - reference: handwriting on a ruled page
- [Pen-writing-notes-studying.jpg](https://commons.wikimedia.org/wiki/File:Pen-writing-notes-studying.jpg) - CC0 - Tookapic (Pexels) - reference: ruled notebook page, blue ink

### Draw it like this

A cream ruled page with a red margin line and our own handwritten notes in blue ink (Caveat font): "New server = found / in minutes. Keys, / default deny, no .env", with a tiny sketch of a server, a brick wall and a key. No name on the page.

## Spool (house mascot)

### Images

- [Spool, our own character (remotion/lib/Mascot.tsx)](remotion/lib/Mascot.tsx) - original house art - Unspool - no outside image

### Draw it like this

The house mascot, unchanged; it acts each line with the existing poses (point, open-palm, shrug, hold with stopwatch, think, facepalm, thumbs-up, stop).
