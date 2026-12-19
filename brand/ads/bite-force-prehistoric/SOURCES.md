# Bite force, prehistoric: sources for every number

Weight equivalent on screen = force in newtons / 9.81 (kg-force), rounded to 1 kg under 100 kg and to 10 kg above.
The page checks each kg against its N and that the order is strictly increasing (`web/index.html`, the `A` table).
**Every entry is a model estimate** (fossils cannot be bite-tested): each card shows "est." and the voice says
"an estimated", "around" or "about". Every figure below was read in the source itself (abstract, results text or
table) on 2026-12-14.

| # | Animal | Exact figure (N) | On screen | Kind of estimate | Source |
|---|---|---|---|---|---|
| 1 | Dire wolf (*Canis dirus*, now *Aenocyon dirus*) | **893 N** canine bite (CBs), 50.8 kg animal | 91 kg est. | "dry skull" lever model | Wroe S, McHenry C, Thomason J (2005). Bite club: comparative bite force in big biting mammals and the prediction of predatory behaviour in fossil taxa. *Proceedings of the Royal Society B* 272:619–625. https://doi.org/10.1098/rspb.2004.2986 (Table 1: "Canis dirus † … 50.8 … 893 … 163") |
| 2 | Saber-toothed cat (*Smilodon fatalis*) | **1,104 N** jaw-muscle bite at the canines (vs 3,388 N for a lion, same method) | 110 kg est. | 3D finite-element / dry-skull model | McHenry CR, Wroe S, Clausen PD, Moreno K, Cunningham E (2007). Supermodeled sabercat, predatory behavior in *Smilodon fatalis* revealed by high-resolution 3D computer simulation. *PNAS* 104(41):16010–16015. https://doi.org/10.1073/pnas.0706086104 (Fig. 4: "lion biting at 3,388 N (Left) and S. fatalis biting at 1,104 N"; abstract: "bite force driven by jaw muscles was relatively weak in S. fatalis, one-third that of a lion") |
| 3 | Marsupial lion (*Thylacoleo carnifex*) | **1,692 N** canine bite, 109.4 kg animal | 170 kg est. | "dry skull" lever model | Wroe et al. (2005), *Proc. R. Soc. B* 272:619–625 (above), Table 1: "Thylacoleo carnifex † … 109.4 … 1692 … 194" |
| 4 | *Dunkleosteus terrelli* | **5,363 N** at the posterior blade (4,414 N at the anterior fang), a 6 m, ~1,000 kg fish | 550 kg est. | biomechanical (four-bar linkage) model | Anderson PSL, Westneat MW (2007). Feeding mechanics and bite force modelling of the skull of *Dunkleosteus terrelli*, an ancient apex predator. *Biology Letters* 3(1):76–79. https://doi.org/10.1098/rsbl.2006.0569 (results: "maximum bite forces of 4414 N on the anterior fang and 5363 N on the posterior part of the blade"; abstract: "more than 5300 N at the rear dental plates") |
| 5 | *Allosaurus* | **6,809 N** posterior teeth, initial model (range after the 2018 correction 5,149–8,163 N) | 690 kg est. | multi-body dynamics model | Bates KT, Falkingham PL (2012). Estimating maximum bite performance in *Tyrannosaurus rex* using multi-body dynamics. *Biology Letters* 8:660–664. https://doi.org/10.1098/rsbl.2012.0056 (Table 2, "Allosaurus, initial model, posterior teeth 6809"); correction: *Biology Letters* 14:20180160, https://doi.org/10.1098/rsbl.2018.0160 (initial 6,809 N unchanged) |
| 6 | *Tyrannosaurus rex* | **44,940 N** posterior teeth, adult, initial model (corrected range 33,123–53,735 N) | 4,580 kg est. | multi-body dynamics model | Bates & Falkingham (2012) (above), Table 2 "adult T. rex, initial model, posterior teeth 44 940"; 2018 correction leaves the initial value unchanged |
| 7 | *Purussaurus brasiliensis* | **69,039.2 N** sustained bite (95% prediction limits 41,274.6–115,480.4 N), 12.5 m, ~8.4 t caiman | 7,040 kg est. | regression from living crocodylians | Aureliano T, Ghilardi AM, Guilherme E, Souza-Filho JP, Cavalcanti M, Riff D (2015). Morphometry, bite-force, and paleobiology of the Late Miocene caiman *Purussaurus brasiliensis*. *PLoS ONE* 10(2):e0117944. https://doi.org/10.1371/journal.pone.0117944 (Table 3; abstract: "sustained bite forces of 69,000 N (around 7 metric tons-force)") |
| 8 | *Deinosuchus riograndensis* | **102,803 N** (upper bound of crocodylian history), 11 m, 3,450 kg | 10,480 kg est. ("an estimated") | regression from bite forces measured in all 23 living crocodylians | Erickson GM et al. (2012). Insights into the ecology and evolutionary success of crocodilians revealed through bite-force and tooth-pressure experimentation. *PLoS ONE* 7(3):e31781. https://doi.org/10.1371/journal.pone.0031781 ("the historical range of adult bite-force values for Crocodylia as a whole may have spanned from 628 N to 102,803 N … 11 m TL, 3,450 kg Deinosuchus riograndensis"; the authors note the Deinosuchus figure "is more tenuous") |

kg check: 893/9.81 = 91.0 · 1104/9.81 = 112.5 · 1692/9.81 = 172.5 · 5363/9.81 = 546.7 · 6809/9.81 = 694.1 ·
44940/9.81 = 4581.0 · 69039/9.81 = 7037.6 · 102803/9.81 = 10479.4.

## What the voice says about them
- "Was T. rex the hardest biter ever?" (hook) is answered by the last two cards: Purussaurus (7,040 kg est.) "beats it" and
  Deinosuchus (10,480 kg est.) is "more than double T. rex" (10,479 / 4,581 = 2.29). The video does not claim Deinosuchus
  is the strongest bite ever (megalodon's upper estimate, 182,201 N in Wroe et al. 2008, is higher; it was the first
  video's subject and is left out here).
- "A saber-toothed cat? Only about one hundred ten. Huge fangs, weak jaws.": McHenry 2007, jaw-muscle bite one-third of
  a lion's ("relatively weak"); the paper argues neck muscles added force to the killing bite.
- "Dunkleosteus, an armored fish": a placoderm, an armoured fish (Anderson & Westneat 2007).
- "Purussaurus … a giant caiman": a caimanine alligatorid (Aureliano 2015, "Late Miocene caiman").
- The different methods (dry-skull lever, finite element, multi-body dynamics, regression) are not directly comparable;
  the ranking uses each paper's own headline number, all labelled "est.".

## Not used
- *Sarcosuchus*: the 18,000 lb figure found is a 2002 news report of Erickson's extrapolation, not a figure read in a paper.
- *Livyatan*, mosasaurs, terror birds: no peer-reviewed bite-force number found and read in the time available.
- Megalodon: used in the first bite-force video; left out so this one has its own payoff.

Searches and page reads were made through Exa and WebSearch (no names, brand or domain sent).
