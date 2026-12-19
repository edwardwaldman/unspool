# What happens to a new server

Written by Claude Code in this session from research.md, following rules/script.md and rules/hook.md (standing in for the script stage, which needs ANTHROPIC_API_KEY). Owner request: "Recreate this" (owner reference #7). The reference sets only the quality bar, the shot types and the pacing; this script, its order, its wording and its picture plan are our own, written from the published sources below. The reference creator's own experiment and numbers are not used, and we claim no experiment of our own. Spool presents it in our own voice (same ElevenLabs voice as how-touchscreens-work).

Different structure from the reference: the reference opens on a "what if" set-up and tells a first-person story of one server, globe first. Ours opens on a stopwatch question with the answer held back, gives the published answer in the second line, then asks "How?" and answers in two routes (the address sweep, the certificate log), then what bots want (.env, Docker), the firewall twist, a fix list, and a loop back to the stopwatch.

## Hook options
1. "How fast do strangers find a secret server?" (pattern 5 direct question, with a familiar object: a stopwatch ticking next to the server) - scores: stop 5, truth 5, speed 5, visual 5, loop 5 = 25
2. "Your new server's first break-in try: 52 seconds." (pattern 1, shocking stat) - scores: stop 5, truth 4, speed 3, visual 5, loop 3 = 20 (gives the answer away; "your" overstates one study)
3. "Nobody knows this server exists. So who's knocking?" (pattern 4, curiosity gap) - scores: stop 4, truth 5, speed 4, visual 4, loop 3 = 20
**Chosen:** 1. Eight words, one sentence, question word at 0.0 s and the payload "strangers" by about 0.6 s. Familiar object: a stopwatch standing beside a plain, unbranded server, already running on frame 0; it is the one thing to read. The answer (52 s) is held back to line 2 and the "how" to the rest of the video. Spool off for the hook. The last line "Still think your server's a secret?" leads straight back into it.
**Formula:** hook-setup-payoff: the answer (one study), the login rate, how they find you (every address swept; the certificate log), what they want (.env, open Docker API), the twist (Docker skips UFW), the fixes.

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | How fast do strangers find a secret server? | [1] |
| 2 | setup | In one honeypot study, 52 seconds. | [1][2] |
| 3 | payoff | Then about 13 login tries a minute. | [1] |
| 4 | payoff | How? IPv4 has only 4.3 billion addresses. | [3] |
| 5 | payoff | A free scanner sweeps them all in under 45 minutes. | [4] |
| 6 | payoff | Got a domain? Its certificate goes in a public log. | [5][6] |
| 7 | payoff | Bots watch it. First visit: about 6 minutes later. | [7] |
| 8 | payoff | They ask for your .env file: passwords and API keys. | [8][9] |
| 9 | payoff | An open Docker API? Mostly crypto miners. | [10][11] |
| 10 | twist | And Docker's published ports can skip your UFW firewall. | [12][13] |
| 11 | payoff | Use SSH keys, not passwords. | [1][14] |
| 12 | payoff | Deny by default. Open only the ports you need. | [15][12] |
| 13 | payoff | Keep .env out of your web folder. | [8][9] |
| 14 | cta | Snap your notes, and Unspool turns them into reels and quizzes. | [-] |
| 15 | loop | Still think your server's a secret? | [-] |

## Voice text
How fast do strangers find a secret server? In one honeypot study, 52 seconds. Then about 13 login tries a minute. How? IPv4 has only 4.3 billion addresses. A free scanner sweeps them all in under 45 minutes. Got a domain? Its certificate goes in a public log. Bots watch it. First visit: about 6 minutes later. They ask for your .env file: passwords and API keys. An open Docker API? Mostly crypto miners. And Docker's published ports can skip your UFW firewall. Use SSH keys, not passwords. Deny by default. Open only the ports you need. Keep .env out of your web folder. Snap your notes, and Unspool turns them into reels and quizzes. Still think your server's a secret?

## Notes on accuracy
- Line 1: "secret server" = a new server nobody was told about (Sophos's honeypots were unaffiliated and unannounced).
- Line 2: Sophos measured the time from going live to the first attack per honeypot; 52 s was the fastest of ten (Sao Paulo), others took up to 1 h 45 min. "In one honeypot study" + footnote "Sophos, 2019". We never say "your server" will be found in 52 s.
- Line 3: Sophos average once established: 13 login attempts a minute per honeypot (SSH).
- Line 4: 2^32 = 4,294,967,296 (RFC 791). "4.3 billion" is that number rounded.
- Line 5: ZMap paper: the whole IPv4 space "in under 45 minutes" on one machine near gigabit speed. ZMap is open source ("free").
- Line 6: RFC 6962: publicly trusted CAs log certificates publicly; anyone can search (crt.sh).
- Line 7: Kondracki et al. 2022: first request 5.9 minutes after the certificate on average -> "about 6 minutes". Not their fastest case.
- Line 8: SANS ISC, CISA AA24-016A, Unit 42 2024: bots request /.env; it holds credentials and API keys.
- Line 9: Unit 42 2021 Docker daemon honeypot: more than 75% of 850 attacks were cryptojacking. "Mostly" = that study; footnote "Unit 42, 2021".
- Line 10: Docker docs: published ports are routed in the nat table before ufw's INPUT chain, "effectively ignoring your firewall configuration". "can skip" because it depends on publishing.
- Lines 11-13: Ubuntu Server docs (ufw, OpenSSH keys), Docker docs, SANS/Unit 42 on .env.
- Line 14: house CTA with the snap line (brand/ads/README.md): unspool.cc on the phone. 11 words (the house line).
- No brand logo appears (no cloud provider, no Docker whale, no coin logo). The container is a generic shipping-container box; the coin is a generic gold coin.

## Sources
1. Boddy, M. (2019). Exposed: Cyberattacks on Cloud Honeypots. Sophos white paper. https://assets.sophos.com/X24WTUEQ/at/rgbjvgnx6qwwj7wvx764rmbn/sophos-exposed-cyberattacks-on-cloud-honeypots-wp.pdf
2. Sophos (2019). Cybercriminals Attack Cloud Server Honeypot Within 52 Seconds. Press release. https://www.sophos.com/en-us/press/press-releases/2019/04/cybercriminals-attack-cloud-server-honeypot-within-52-seconds
3. Postel, J. (1981). RFC 791: Internet Protocol. https://www.rfc-editor.org/rfc/rfc791
4. Durumeric, Z., Wustrow, E., Halderman, J. A. (2013). ZMap: Fast Internet-wide Scanning and Its Security Applications. USENIX Security. https://www.usenix.org/conference/usenixsecurity13/technical-sessions/paper/durumeric
5. Laurie, B., Langley, A., Kasper, E. (2013). RFC 6962: Certificate Transparency. https://www.rfc-editor.org/rfc/rfc6962
6. crt.sh Certificate Search. https://crt.sh/
7. Kondracki, B., So, J., Nikiforakis, N. (2022). Uninvited Guests: Analyzing the Identity and Behavior of Certificate Transparency Bots. USENIX Security. https://www.usenix.org/system/files/sec22-kondracki.pdf
8. Mertens, X. (2023). Increased Number of Configuration File Scans. SANS ISC diary 29806. https://isc.sans.edu/diary/29806
9. FBI and CISA (2024). AA24-016A: Known IOCs Associated with Androxgh0st Malware. https://www.cisa.gov/sites/default/files/2024-01/aa24-016a-known-indicators-of-compromise-associated-with-adroxgh0st-malware%5F0.pdf
10. Sasson, A. (2021). Docker Honeypot Reveals Cryptojacking as Most Common Cloud Threat. Unit 42. https://unit42.paloaltonetworks.com/docker-honeypot/
11. Aqua Security (2018). Cryptocurrency Miners Abusing Containers: Anatomy of an Attack. https://www.aquasec.com/blog/cryptocurrency-miners-abusing-containers-anatomy-of-an-attempted-attack/
12. Docker Docs. Packet filtering and firewalls ("Docker and ufw"). https://docs.docker.com/engine/network/packet-filtering-firewalls/
13. chaifeng. ufw-docker (README). https://github.com/chaifeng/ufw-docker
14. Ubuntu Server documentation. OpenSSH server. https://documentation.ubuntu.com/server/how-to/security/openssh-server/
15. Ubuntu Server documentation. Firewall (ufw). https://documentation.ubuntu.com/server/how-to/security/firewalls/
