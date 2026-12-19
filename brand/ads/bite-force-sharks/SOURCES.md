# Shark bite force, ranked: sources for every number

Every shark is compared on its **front-teeth (anterior) bite**, the one figure published for all eight; back-of-the-jaw
bites are higher (e.g. bull shark 5,914 N, great white 18,216 N, megalodon 182,201 N), so they are not mixed in. (The
first bite-force ad, `brand/ads/bite-force`, used the great white's and megalodon's posterior figures; this one says
"FRONT TEETH" on every card instead.)
Weight equivalent on screen = force in newtons / 9.81 (kg-force), rounded to 1 kg under 100 kg and to 10 kg above.
The page checks each kg against its N and that the order is strictly increasing (`web/index.html`, the `A` table).
"est." on screen and "an estimated ..." in the voice = a model / calculated figure, not a measurement.
Every figure below was read in the source itself (abstract, results text or table) on 2026-12-14.

| # | Shark | Exact figure (N) | On screen | Measured or model | Source |
|---|---|---|---|---|---|
| 1 | Spiny dogfish (*Squalus acanthias*) | **19.57 N** maximum measured, at the tip of the jaws (tetanic stimulation of the jaw muscle) | 2 kg | measured | Huber DR, Motta PJ (2004). Comparative analysis of methods for determining bite force in the spiny dogfish *Squalus acanthias*. *Journal of Experimental Zoology* 301A:26–37. https://doi.org/10.1002/jez.a.20003 (abstract: "From all analyses the maximum bite force measured was 19.57 N") |
| 2 | Bonnethead (*Sphyrna tiburo*) | **25.7 N** maximum theoretical bite, anterior (107.9 N posterior) | 3 kg est. | model | Mara KR, Motta PJ, Huber DR (2010). Bite force and performance in the durophagous bonnethead shark, *Sphyrna tiburo*. *Journal of Experimental Zoology A* 313A:95–105. https://doi.org/10.1002/jez.576 (abstract: "Maximum theoretical bite force ranged from 25.7 N anteriorly to 107.9 N posteriorly") |
| 3 | Horn shark (*Heterodontus francisci*) | **187 N** mean maximum bite of restrained sharks (free-swimming mean 95 N, max 133 N; theoretical 128 N anterior) | 19 kg | measured | Huber DR, Eason TG, Hueter RE, Motta PJ (2005). Analysis of the bite force and mechanical design of the feeding mechanism of the durophagous horn shark *Heterodontus francisci*. *Journal of Experimental Biology* 208:3553–3571. https://doi.org/10.1242/jeb.01816 (abstract: "Bite force measurements from restrained individuals (187 N) were significantly greater than those from free-swimming individuals (95 N)") |
| 4 | Blacktip shark (*Carcharhinus limbatus*) | **423 N** theoretical, at the front of the jaws, 152 cm shark (1,083 N at the back teeth) | 43 kg est. | model | Huber DR, Weggelaar CL, Motta PJ (2006). Scaling of bite force in the blacktip shark *Carcharhinus limbatus*. *Zoology* 109:109–119. https://doi.org/10.1016/j.zool.2005.12.002 (abstract: theoretical bite force "ranged from 32 N (61 cm TL) to 423 N (152 cm TL) at the anterior tips of the jaws and 107 to 1083 N at the posterior teeth"; the 423 N is repeated in Habegger et al. 2012 and Grubich et al. 2012 SI Table 2) |
| 5 | Bull shark (*Carcharhinus leucas*) | **2,128 N** theoretical, most anterior bite point, 285 cm shark (5,914 N most posterior) | 220 kg est. | model | Habegger ML, Motta PJ, Huber DR, Dean MN (2012). Feeding biomechanics and theoretical calculations of bite force in bull sharks (*Carcharhinus leucas*) during ontogeny. *Zoology* 115(6):354–364. https://doi.org/10.1016/j.zool.2012.04.007 (abstract: "Theoretical bite force ranged from 36 to 2128 N at the most anterior bite point, and 170 to 5914 N at the most posterior bite point") |
| 6 | Great hammerhead (*Sphyrna mokarran*) | **2,432 N** anterior bite, calculated from jaw muscles and jaw geometry, one 580.6 kg shark | 250 kg est. | model | Huber DR, Claes JM, Mallefet J, Herrel A (2009). Is extreme bite performance associated with extreme morphologies in sharks? *Physiological and Biochemical Zoology* 82(1):20–28. https://doi.org/10.1086/588177 (Table 1: *Sphyrna mokarran*, mass 580,598 g, anterior bite force 2,432.00 N, method 1 = morphology; data from Huber & Mara, unpublished manuscript). The same 2,432 N appears in the comparison table of Mara et al. 2010 (above; reproduced in Mara 2010, USF dissertation, Table 3.3) and Grubich et al. 2012, *Sci. Rep.* 2:1009, SI Table 2 |
| 7 | Great white (*Carcharodon carcharias*) | **9,320 N** maximum anterior bite, scaled to a 6.4 m, 3,324 kg shark (18,216 N posterior) | 950 kg est. | finite-element model + scaling | Wroe S, Huber DR, Lowry M, McHenry C, Moreno K, Clausen P, Ferrara TL, Cunningham E, Dean MN, Summers AP (2008). Three-dimensional computer analysis of white shark jaw mechanics: how hard can a great white bite? *Journal of Zoology* 276:336–342. https://doi.org/10.1111/j.1469-7998.2008.00494.x (Results and Table 2: "a 6.4 m, 3324 kg white shark yields maximum anterior and posterior bite forces of 9320 and 18 216 N") |
| 8 | Megalodon (*Otodus / Carcharodon megalodon*) | **93,127 N** anterior bite at the maximum body mass (103,197 kg); 55,522 N at the conservative mass | 9,490 kg est. ("upper estimate") | finite-element model + scaling | Wroe S et al. (2008), above. Table 2 and Results: "between 55 522 and 93 127 N in an anterior bite and between 108 514 and 182 201 N in a posterior bite" |

kg check: 19.57/9.81 = 2.0 · 25.7/9.81 = 2.6 · 187/9.81 = 19.1 · 423/9.81 = 43.1 · 2128/9.81 = 216.9 · 2432/9.81 = 247.9 ·
9320/9.81 = 950.1 · 93127/9.81 = 9493.1.

## What the voice says about them
- "A spiny dogfish bites with about two kilos": the 19.57 N measured maximum.
- "A bonnethead, the mini hammerhead": the bonnethead is the smallest hammerhead-family (Sphyrnidae) shark in this list; "an estimated three" = 25.7 N theoretical.
- "A horn shark, the shell cracker: nineteen": horn sharks eat hard-shelled prey (Huber et al. 2005, "consumption of hard prey"); 187 N measured in restrained sharks.
- "A great hammerhead edges past it" (the bull shark): 2,432 N vs 2,128 N, both front-teeth model figures.
- "And megalodon? An estimated nine thousand four hundred ninety kilos": the upper of Wroe 2008's two anterior estimates, labelled "upper estimate" and "est." on screen.
- Sticker "SHELL? MAYBE." (bonnethead): Mara et al. 2010 found blue crab fracture forces (30–490 N) range well above the bonnethead's bite.

## Not used
- Tiger shark, shortfin mako: no published bite-force figure found and read.
- Sand tiger (Ferrara et al. 2011, *J. Biomech.* 44:430–435: 544 N at a 55° gape, 198 cm shark): the paper does not say which bite point (front or back), so it is left out of a front-teeth ranking.
- Lemon shark (79 N) and other figures that only appear in a dissertation or "unpublished" table rows without a published primary.

Searches and page reads were made through Exa (no names, brand or domain sent).
