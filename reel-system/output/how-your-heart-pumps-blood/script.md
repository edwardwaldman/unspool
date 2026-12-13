# How your heart pumps blood

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY).

## Hook options
1. "Four rooms, four doors, one exact order." (exploded view + count promise) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "Your heart beats about 100,000 times a day." (shocking stat) - scores: stop 4, truth 5, speed 4, visual 3, loop 2 = 18
3. "Every heart diagram you've seen is flipped." (you've been reading it wrong) - scores: stop 5, truth 3, speed 5, visual 4, loop 2 = 19
**Chosen:** 1. The count is the payload and lands on the first word, it is one picture on frame 0 (the heart bursting into its four chambers, with the four valves between them), the promise of "one exact order" is what the walkthrough pays off, and the loop line "Say it back: four rooms, four doors..." runs straight into it. Option 2 is true but a number with no picture of the process; option 3 overstates: diagrams aren't flipped, they follow a convention, so it becomes the twist instead.
**Formula:** N parts, one order

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | Four rooms, four doors, one exact order. | [1][2] |
| 2 | setup | That's your heart, about 100,000 beats a day. | [2][3] |
| 3 | part 1 | Room one, the right atrium, takes blood from your body. | [1] |
| 4 | part 2 | Through the tricuspid valve to room two, the right ventricle. | [1] |
| 5 | part 2 | Out the pulmonary valve, to your lungs. | [1] |
| 6 | part 3 | Room three, the left atrium, takes it back. | [1] |
| 7 | part 4 | Through the mitral valve to room four, the left ventricle. | [1][5] |
| 8 | part 4 | Out the aortic valve: 5 to 6 liters a minute at rest. | [1][4][6] |
| 9 | mistake | The classic mistake: reading the diagram's left as the heart's left. | [7][8] |
| 10 | fix | Diagrams face you, so its left is on your right. | [7][8][9] |
| 11 | cta | Unspool turns diagrams into quick quizzes. | [-] |
| 12 | loop | Say it back: four rooms, four doors... | [-] |

## Voice text
Four rooms, four doors, one exact order. That's your heart, about 100,000 beats a day. Room one, the right atrium, takes blood from your body. Through the tricuspid valve to room two, the right ventricle. Out the pulmonary valve, to your lungs. Room three, the left atrium, takes it back. Through the mitral valve to room four, the left ventricle. Out the aortic valve: 5 to 6 liters a minute at rest. The classic mistake: reading the diagram's left as the heart's left. Diagrams face you, so its left is on your right. Unspool turns diagrams into quick quizzes. Say it back: four rooms, four doors...

## Notes on accuracy
- Line 1: four chambers ("rooms") and four valves ("doors"); the valves stop backflow, so the order is fixed (NHLBI).
- Line 2: "about 100,000" beats a day in both Michigan Medicine and Cleveland Clinic.
- Lines 3-8: the path exactly as NHLBI gives it (vena cava -> right atrium -> tricuspid -> right ventricle -> pulmonary valve -> pulmonary artery -> lungs -> pulmonary veins -> left atrium -> mitral -> left ventricle -> aortic valve -> aorta). The vessels are shown and labelled on screen, not spoken.
- Line 7 (on screen only): left ventricle peak-systolic pressure averages 130 mm Hg vs 25 mm Hg in the right ventricle (MSD Manual table), shown as a spec callout "130 mm Hg" with the sub-line "vs 25 on the right".
- Line 8: cardiac output 5-6 L/min at rest (StatPearls; Cleveland Clinic).
- Lines 9-10: diagrams follow the convention of a person facing you (anatomical position), so the heart's left side is on the viewer's right; revision guides name it as a common confusion.

## Sources
1. National Heart, Lung, and Blood Institute (2025). How Blood Flows through the Heart. https://www.nhlbi.nih.gov/health/heart/blood-flow
2. Michigan Medicine (2019, updated 2020). Anatomy of a Human Heart. https://www.michiganmedicine.org/health-lab/anatomy-human-heart
3. Cleveland Clinic (2023). 30 Facts About Your Heart. https://health.clevelandclinic.org/fun-facts-about-your-heart
4. King, J., & Lowery, D. R. (2023). Physiology, Cardiac Output. StatPearls. https://www.ncbi.nlm.nih.gov/books/NBK470455/
5. MSD Manual Professional Edition. Normal Pressures in the Heart and Great Vessels. https://www.msdmanuals.com/professional/multimedia/table/normal-pressures-in-the-heart-and-great-vessels
6. Cleveland Clinic (2022). Cardiac Output. https://my.clevelandclinic.org/health/diagnostics/23344-cardiac-output
7. Melby, A. Anatomy of the Heart. University of Washington Pressbooks. https://uw.pressbooks.pub/pbio376/chapter/anatomy-of-the-heart/
8. Save My Exams. The Heart (AQA GCSE Biology), Examiner Tips. https://www.savemyexams.com/gcse/biology/aqa/18/revision-notes/2-organisation/2-2-organisation-the-cardiovascular-and-respiratory-system/2-2-2-the-heart/
9. Anderson, R. H., Razavi, R., & Taylor, A. M. (2004). Cardiac anatomy revisited. Journal of Anatomy 205(3), 159-177. https://pmc.ncbi.nlm.nih.gov/articles/PMC1571338/
