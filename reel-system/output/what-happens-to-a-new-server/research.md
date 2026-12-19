# Research: what happens to a new server

Written by Claude Code in this session (standing in for the research stage, which needs ANTHROPIC_API_KEY). Every fact below was read on the source page itself (fetched with the Exa reader, or quoted in search highlights from the page), not taken from memory. Owner request: "Recreate this" (owner reference #7, an 88 s animated explainer about putting a new server on the internet and telling nobody). House rule: the reference sets only the quality bar, the shot types and the pacing. Its creator ran their own server and quoted their own results (a time to the first attempt, a count of failed logins, a delay after a certificate); **none of those numbers is used here and we claim no experiment of our own**. Every number below comes from a published study or document, and the script says so ("in one honeypot study", "researchers").

Defensive and educational only: the only commands shown on screen are `ufw`, `ssh-keygen` and `nmap` against our own (documentation-range) address. Every IP on screen is in 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24 (RFC 5737) and every domain is example.com (RFC 2606).

subjects: rack server; stopwatch; terminal window; network ports panel; IPv4 address map; TLS certificate padlock; shipping container; firewall brick wall; key; gold coin

## 1. How fast a new, unannounced server is found (honeypots)
- Sophos, "Exposed: Cyberattacks on Cloud Honeypots" (Matt Boddy, 2019), white paper: ten SSH honeypots in ten AWS regions for 30 days. "When the honeypots first went online, it took attackers no time at all to discover the SSH service and for login attempts to start. In one instance, our device was attacked in less than one minute from deployment. However, in others it took nearly two hours before login attempts began." Its chart of time to first attack: Sao Paulo 0:00:52 (the fastest), Ireland 1:44:59 (the slowest). The honeypots were "not affiliated with Sophos or any other company other than, perhaps, the hosting provider" (unannounced). https://assets.sophos.com/X24WTUEQ/at/rgbjvgnx6qwwj7wvx764rmbn/sophos-exposed-cyberattacks-on-cloud-honeypots-wp.pdf
- Sophos press release, 9 April 2019: "cybercriminals attacked one of the cloud server honeypots in the study within 52 seconds of the honeypot going live in Sao Paulo, Brazil." https://www.sophos.com/en-us/press/press-releases/2019/04/cybercriminals-attack-cloud-server-honeypot-within-52-seconds
  - Spoken: "In one honeypot study, 52 seconds." (the fastest of the ten; the footnote says "Sophos, 2019").
- Palo Alto Networks Unit 42, "Observing Attacks Against Hundreds of Exposed Services in Public Clouds" (Jay Chen, 22 Nov 2021): 320 honeypots (SSH, Samba, Postgres, RDP) with weak accounts; "80% of the 320 honeypots were compromised within 24 hours and all of the honeypots were compromised within a week." "SSH was the most attacked application." https://unit42.paloaltonetworks.com/exposed-services-public-clouds/ (background, not spoken)

## 2. How many login attempts an exposed SSH server gets
- Sophos white paper (above), Finding 2: "Once the honeypots were well established, each device saw an average of 13 login attempts per minute, or about 757 per hour." "The honeypots in this test simulate the Secure Shell (SSH) service and, therefore, measure SSH login attempts." 5,447,956 logins in all; 'root' was 5,211,644 of them.
  - Spoken: "Then about 13 login tries a minute." On screen: "13 / min" with "SSH logins per server (avg)" and the source "Sophos, 2019". About 18,000 a day (757 x 24 = 18,168) is shown only as the running counter's pace, never as a claim.

## 3. Every IPv4 address can be scanned in under 45 minutes
- IPv4 addresses are 32 bits (RFC 791, "Addresses are fixed length of four octets (32 bits)"): 2^32 = 4,294,967,296, about 4.3 billion. https://www.rfc-editor.org/rfc/rfc791
- Durumeric, Wustrow and Halderman, "ZMap: Fast Internet-wide Scanning and Its Security Applications", 22nd USENIX Security Symposium, 2013: ZMap is "a modular, open-source network scanner ... capable of surveying the entire IPv4 address space in under 45 minutes from user space on a single machine, approaching the theoretical maximum speed of gigabit Ethernet." https://www.usenix.org/conference/usenixsecurity13/technical-sessions/paper/durumeric
  - Spoken: "IPv4 has only 4.3 billion addresses. A free scanner sweeps them all in under 45 minutes." ("free" = open source.) On screen the counter reads 4,294,967,296; the scan clock runs to 44:59 with "on a gigabit link".
- Our own server's address on screen is 192.0.2.74 (RFC 5737 documentation range). The scan shown is the research scanner idea, not a command; the only `nmap` shown is against 192.0.2.74, i.e. checking your own server.

## 4. Certificate Transparency: a new domain is announced to everyone
- RFC 6962, "Certificate Transparency" (Laurie, Langley, Kasper, 2013): "an experimental protocol for publicly logging the existence of Transport Layer Security (TLS) certificates as they are issued or observed, in a manner that allows anyone to audit certificate authority (CA) activity". (Obsoleted by RFC 9162, CT 2.0.) https://www.rfc-editor.org/rfc/rfc6962
- crt.sh is a public search engine over the CT logs ("Certificate Search", Sectigo). https://crt.sh/
- Kondracki, So and Nikiforakis, "Uninvited Guests: Analyzing the Identity and Behavior of Certificate Transparency Bots", 31st USENIX Security Symposium, 2022: CTPOT created 4,657 certificates for brand-new domains over ten weeks, which "attract[ed] 1.5 million web requests from 31,898 unique IP addresses". "On average, the first requests towards our domains occurred 5.9 minutes after a certificate was registered for that domain." https://www.usenix.org/system/files/sec22-kondracki.pdf
  - Spoken: "Got a domain? Its certificate goes in a public log. Bots watch it. First visit: about 6 minutes later." On screen "~6 min" with "first visit, on average" and the source "Kondracki 2022".
  - (The same paper also reports a fastest case; we do not use it.)
- Delft thesis (T.M. Nguyen, 2022), "Measuring the Impact of Certificate Transparency on Scanning Traffic": first HTTP request 60 seconds after issuance vs 2.7 days for a control domain with no CT entry. https://resolver.tudelft.nl/de64e966-6c5d-46a0-89c0-e1f7305df685 (background)

## 5. Bots ask for the .env file (passwords and API keys)
- SANS Internet Storm Center diary 29806, "Increased Number of Configuration File Scans" (Xavier Mertens, 3 May 2023): .env files "contain credentials in key-value format for services ... Of course, bots are looking for such files." Top URI in his logs: "/.env 22004" requests. https://isc.sans.edu/diary/29806
- FBI and CISA advisory AA24-016A (Androxgh0st), 16 Jan 2024: "Threat actors often target .env files to steal these credentials within the environment variables. If the .env file is exposed, threat actors will issue a GET request to the /.env URI". https://www.cisa.gov/sites/default/files/2024-01/aa24-016a-known-indicators-of-compromise-associated-with-adroxgh0st-malware%5F0.pdf
- Unit 42, "Leaked Environment Variables Allow Large-Scale Extortion Operation in Cloud Environments" (15 Aug 2024): "These files often contain secrets such as hard-coded cloud provider access keys, software-as-a-service (SaaS) API keys and database login information"; the campaign "targeted 110,000 domains". https://unit42.paloaltonetworks.com/large-scale-cloud-extortion-operation/
  - Spoken: "They ask for your .env file: passwords and API keys." On screen the request line `GET /.env` from 203.0.113.9 and a redacted file card (`DB_PASSWORD=••••••`, `API_KEY=••••••`); no real key format.

## 6. Open Docker API: crypto miners
- Unit 42, "Docker Honeypot Reveals Cryptojacking as Most Common Cloud Threat" (Aviv Sasson, 27 May 2021): a honeypot mimicking a misconfigured Docker daemon saw "850 attacks. More than 75% were cryptojacking attacks"; "the honeypot was attacked approximately every 90 minutes". "There is no authentication or authorization mechanism by default when using a TCP socket." https://unit42.paloaltonetworks.com/docker-honeypot/
- Aqua Security, "Cryptocurrency Miners Abusing Containers" (2018): Docker daemon TCP default ports "Port 2375 for plain HTTP connections"; the attacker's imported image was a Monero (XMR) miner. https://www.aquasec.com/blog/cryptocurrency-miners-abusing-containers-anatomy-of-an-attempted-attack/
  - Spoken: "An open Docker API? Mostly crypto miners." On screen: port 2375 "no auth", "75%+ cryptojacking" with "Unit 42, 2021". The coin is a generic gold coin with a pickaxe, no currency logo.

## 7. Docker-published ports skip UFW
- Docker Docs, "Packet filtering and firewalls", section "Docker and ufw": "When you publish a container's ports using Docker, traffic to and from that container gets diverted before it goes through the ufw firewall settings. Docker routes container traffic in the nat table, which means that packets are diverted before it reaches the INPUT and OUTPUT chains that ufw uses. Packets are routed before the firewall rules can be applied, effectively ignoring your firewall configuration." https://docs.docker.com/engine/network/packet-filtering-firewalls/
- chaifeng/ufw-docker (README): "when Docker is installed, Docker bypass the UFW rules and the published ports can be accessed from outside." Its example: `ufw deny 8080` "will not prevent external access to this port." https://github.com/chaifeng/ufw-docker
  - Spoken: "And Docker's published ports can skip your UFW firewall." On screen: the firewall wall stops packets at its INPUT gate; a pipe marked "nat" carries 8080 past it to the container.

## 8. Staying safe
- Ubuntu Server docs, "Firewall": ufw is "the default firewall configuration tool for Ubuntu"; `sudo ufw allow 22`, `sudo ufw enable`. https://documentation.ubuntu.com/server/how-to/security/firewalls/ ; ufw(8): `ufw default deny incoming`.
- Ubuntu Server docs, "OpenSSH server": "OpenSSH can use many authentication methods, including plain password, public key cryptography"; its key section sets up login with a key pair made by `ssh-keygen`. https://documentation.ubuntu.com/server/how-to/security/openssh-server/
- Sophos white paper (above): "If a device is online, anyone can attempt logging in, so the only line of defense is the password." -> keys instead of passwords.
- SANS ISC 29806 (above): deny access to .env files; Unit 42 2024: "never expose environment files publicly".
- Docker docs (above) + ufw-docker: publish only the ports you need, or bind them to 127.0.0.1.
  - Spoken: "Use SSH keys, not passwords. Deny by default. Open only the ports you need. Keep .env out of your web folder."
