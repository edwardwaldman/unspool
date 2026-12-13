# Research: why one-chip laptops are fast

Written by Claude Code in this session (standing in for the research stage, which needs ANTHROPIC_API_KEY). Every fact below was read on the source page itself (fetched with the Exa reader or web search highlights quoting the page), not taken from memory. Owner request: "Try making this exact video remember have internet references" (owner reference #5, a 63 s explainer about one-chip laptops vs PCs). House rule: the reference gives the topic and the level of polish only; script, metaphor, art, characters and sound here are our own, and no company logos or branded chip art are drawn. Product names appear only as plain text where a fact needs them.

subjects: motherboard; graphics card; RAM stick; processor chip; system on a chip die; PCIe slot; memory on package; library shelves; photocopies paper stack; isometric illustration; laptop; computer architecture diagram

## 1. What a system on a chip is
- Arm, "What is SoC development?" (glossary): an SoC is "a complete processing system, including CPU, memory, I/O, peripherals, and storage, on a single integrated circuit." Why: "Traditionally, the majority of energy is spent on data and bus address cabling. With SoCs, components are internally connected on a single chip which reduces cabling requirements and minimizes power consumption." Key components listed: CPU, memory subsystems, "Peripherals and accelerators: GPUs ...", "Interconnect fabric: On-chip bus system". https://www.arm.com/glossary/soc-development
- Arm Cortex-A Programmer's Guide, "System-on-Chip (SoC)": the term "is not always entirely accurate, because the SoC does not always contain the whole system ... Linux require[s] significant amounts of memory to run, more than is usually possible on a single silicon device." -> memory usually sits next to the die, not on it. https://support.arm.com/documentation/den0013/0400/Introduction/System-on-Chop--SoC-
- Apple, "Apple unleashes M1" (press release, 10 Nov 2020): "Macs and PCs have traditionally used multiple chips for the CPU, I/O, security, and more. Now with M1, these technologies are combined into a single SoC ... M1 also features a unified memory architecture that brings together high-bandwidth, low-latency memory into a single pool within a custom package. This allows all of the technologies in the SoC to access the same data without copying it between multiple pools of memory, further improving performance and efficiency." (maker's claim) https://www.apple.com/newsroom/2020/11/apple-unleashes-m1/

## 2. Unified memory: one pool, no copies
- Apple M1 release (above): one pool "within a custom package"; all parts "access the same data without copying it between multiple pools of memory".
- Apple, "Apple unleashes M5" (press release, 15 Oct 2025): "M5 offers unified memory bandwidth of 153GB/s ... The unified memory architecture enables the entire chip to access a large single pool of memory, which allows MacBook Pro, iPad Pro, and Apple Vision Pro to run larger AI models completely on device." Also "a next-generation 10-core GPU" and "up to a 10-core CPU" on the same chip. https://www.apple.com/newsroom/2025/10/apple-unleashes-m5-the-next-big-leap-in-ai-performance-for-apple-silicon/
- Apple Support, "MacBook Pro (14-inch, M5) - Tech Specs": "153GB/s memory bandwidth"; Memory "16GB, 24GB, or 32GB unified memory". -> the one-chip laptop in the video: 16 GB, 153 GB/s. https://support.apple.com/en-us/125405

## 3. The separate-parts PC: the graphics card's own memory, and the copy over PCIe
- NVIDIA, "GeForce RTX 50 Series Laptops" spec table: GeForce RTX 5060 Laptop GPU "Standard Memory Configuration: 8 GB GDDR7", "Memory Bandwidth: 384 GB/s" (128-bit interface on the compare page). -> a typical gaming laptop / PC graphics card keeps its own 8 GB, however much RAM the PC has (32 GB in the video's example). https://www.nvidia.com/en-us/geforce/laptops/50-series/ and https://www.nvidia.com/en-us/geforce/laptops/compare/
- Notebookcheck, "Lenovo Legion 7 16IAX10 review" (2025): test unit "Intel Core Ultra 7 255HX 20 x 2.3 - 5.2 GHz, Arrow Lake-HX" with "GeForce RTX 5060 Laptop ... 8 GB | 32 GB". -> the part callouts name a real RTX 5060 laptop configuration: Core Ultra 7 255HX processor, RTX 5060 Laptop GPU, 32 GB DDR5. https://www.notebookcheck.net/Lenovo-Legion-7-16IAX10-review-Formidable-Razer-Blade-16-competitor.1122108.0.html
- NVIDIA, CUDA C++ Best Practices Guide, 10.1 "Data Transfer Between Host and Device": "To use CUDA, data values must be transferred from the host to the device. These transfers are costly in terms of performance and should be minimized." "The peak theoretical bandwidth between the device memory and the GPU is much higher (898 GB/s on the NVIDIA Tesla V100, for example) than the peak theoretical bandwidth between host memory and device memory (16 GB/s on the PCIe x16 Gen3). Hence ... it is important to minimize data transfer between the host and the device." -> the "photocopy down a narrow hallway" (host RAM -> PCIe -> graphics memory) is the vendor's own description of the bottleneck. https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
- PCI-SIG FAQ, "What bit rates does the PCIe 5.0 specification support": "PCIe 5.0 adds support for 32.0 Gigabits/second/Lane/direction of raw bandwidth. A PCIe 5.0 Link consisting of 32 Lanes ... provides an effective raw bandwidth of 128.0 Gigabytes/second in each direction simultaneously." -> x16 = 64 GB/s per direction (half of x32). PCI-SIG 6.0 FAQ: "the 32.0 GT/s and 128.0 GB/s bit rate of the PCIe 5.0 specification" (x16, both directions together). https://pcisig.com/what-bit-rates-does-pcie-50-specification-support-and-how-does-it-compare-prior-pcie-generations and https://pcisig.com/what-bit-rate-pcie-60-specification-how-does-it-compare-previous-generations-pcie-technology
  - Spoken as "64 gigs a second, tops": the best case, a full x16 PCIe 5.0 slot in one direction. Many laptop GPUs use fewer lanes; we do not claim a lane count for any product.

## 4. Moving data costs energy (more than the math)
- Horowitz, M. (2014). "Computing's Energy Problem (and what we can do about it)." ISSCC 2014, plenary 1.1 (paper and slides). Rough energy numbers, 45 nm: 32-bit float add 0.9 pJ, 32-bit float multiply ~4 pJ; 64-bit cache read 8 KB 10 pJ, 1 MB 100 pJ; DRAM 1.3-2.6 nJ. Paper: "The energy cost of a DRAM access (1 to 2nJ) is a couple of orders-of-magnitude higher than the cost of an internal cache access or functional operation (10pJ). Part of this high cost comes from the very energy-inefficient I/O that DRAM systems use, which not only takes over 20pJ/bit ..." https://osmarks.net/assets/misc/2014-horowitz.pdf (slides: https://osmarks.net/assets/misc/2014-horowitz-2.pdf)
- Song Han, Stanford CS231n lecture 15 (2017), table "from Mark Horowitz ... ISSCC 2014": 32-bit float MULT 3.7 pJ, 32-bit DRAM read 640 pJ; "Memory access is 3 orders of magnitude more energy expensive than simple arithmetic." https://cs231n.stanford.edu/slides/2017/cs231n_2017_lecture15.pdf
- Arm SoC glossary (section 1): "the majority of energy is spent on data and bus address cabling", which an SoC reduces.
  - Spoken only as "every copy burns energy" (true and conservative). On screen: "640 pJ to fetch, 3.7 pJ to multiply" (32-bit, 45 nm, Horowitz 2014).

## 5. The honest caveat
- The graphics card's own memory is faster than the one-chip laptop's shared pool: RTX 5060 Laptop GPU 384 GB/s (NVIDIA) vs M5 153 GB/s (Apple). So a one-chip laptop is not faster at everything; it wins when work has to be shared and copied, or when the graphics side needs more memory than its own 8 GB (Apple M5: "run larger AI models completely on device").
- CUDA guide (section 3): device memory bandwidth "much higher" than the host link: once data is in the card's own memory, the card is fast.
- No benchmark scores are used anywhere in the video: only spec-sheet figures above.

## 6. The hook race (illustration, computed from the sources above)
Task: the graphics side needs 8 GB of data (the size of the PC card's own memory) that sits in main memory.
- PC laptop (32 GB RAM, graphics card with its own 8 GB at 384 GB/s [NVIDIA spec table]): copy it over PCIe 5.0 x16 at 64 GB/s at best [PCI-SIG FAQ; the copy is the costly step, NVIDIA CUDA Best Practices 10.1], then read it from the card's memory: 8/64 + 8/384 = 0.125 + 0.021 = 0.146 s.
- One-chip laptop (16 GB shared pool at 153 GB/s [Apple M5 release, MacBook Pro (M5) tech specs]): read it in place, no copy [Apple M1 release: "access the same data without copying it"]: 8/153 = 0.052 s.
- Ratio 2.8x, so in the race the PC is at 36% when the one-chip laptop reaches 100%. Best case for the PC (full PCIe 5.0 x16, no driver overhead); real laptop links are often narrower, which would widen the gap. It is an illustration of the copy-vs-shared point, not a benchmark, and is labelled "Illustration" in the video. The caveat line keeps the other side honest: once the data is on the card, its own memory is faster.

## Facts used in the video (and where)
| Claim | Source |
|---|---|
| A graphics card like the RTX 5060 Laptop GPU has its own 8 GB | NVIDIA spec table |
| The one-chip laptop: one 16 GB pool, 153 GB/s | Apple M5 release + MacBook Pro (M5) tech specs |
| Data must be copied from RAM to the graphics card; the copy is the slow step | NVIDIA CUDA Best Practices 10.1 |
| PCIe 5.0 x16: 64 GB/s each way at most | PCI-SIG FAQ |
| Moving data costs energy, far more than arithmetic | Horowitz 2014; CS231n table; Arm glossary |
| One chip: CPU, graphics side by side; memory in the same package; same data, no copy | Apple M1 release; Arm glossary |
| Caveat: the card's own memory is faster (384 vs 153 GB/s) | NVIDIA spec; Apple spec |
| Hook race: the 16 GB one-chip laptop finishes an 8 GB graphics read 2.8x sooner than the 32 GB PC laptop (illustration) | section 6, computed from PCI-SIG, NVIDIA and Apple numbers |
