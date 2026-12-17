# The Unspool logo next to our emails in the inbox

Checked against Apple's, Google's, Yahoo's and Fastmail's own pages on 17 Dec 2026. Prices and rules change: check again before paying for anything.

The round picture beside a sender isn't part of the email: each mail app decides it.

| Where | How | Cost | Status |
| --- | --- | --- | --- |
| Mail on iPhone, iCloud Mail on the web | Apple Business, Branded Mail (section 2) | Free | Do it now |
| Gmail, one sending address | Google Account profile photo (section 3a) | Free | Unproven: Google doesn't document it for mail sent through Resend. Test it |
| Gmail for all our mail; Apple Mail via BIMI | BIMI with a paid certificate (section 3b) | about $650-1,750 a year | Not before about October-December 2027 |
| Fastmail (Yahoo/AOL only for big senders) | BIMI record, no certificate (section 4) | Free | Add with DMARC |

Logo files (square, solid background, mark centred so a round crop keeps all of it):

- `https://www.unspool.cc/bimi/unspool-1024.png`: 1024×1024 PNG for Apple (Apple takes 1024×1024 to 4864×4864, square).
- `https://www.unspool.cc/bimi/unspool.svg`: SVG Tiny PS, 805 bytes (Fastmail allows 16 KB). It carries `width="1024" height="1024"`, because Gmail wants the size in absolute pixels.

## 1. DMARC at "quarantine" (needed by everything below)

Edit the existing `_dmarc` TXT record at Namecheap (Advanced DNS). Never add a second one: two DMARC records count as none.

| When | Host | Type | Value |
| --- | --- | --- | --- |
| Week 1 | `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:<your address from dmarc.postmarkapp.com>;` |
| From week 2 | `_dmarc` | TXT | `v=DMARC1; p=quarantine; pct=100; rua=mailto:<same address>;` |

- Postmark's free service turns the reports into a readable email every Monday. Move to quarantine when it shows only Resend (Amazon SES) and everything passing. Same-day alternative: email yourself each kind of Unspool email at a Gmail address, open it, ⋮ → Show original, and check SPF, DKIM and DMARC all say PASS.
- Keep `pct=100` written out: Apple and Google both ask for it, even though the 2026 DMARC standard (RFC 9989) dropped the tag.
- Don't copy `sp=none` from Postmark's suggested record (Fastmail and BIMI refuse it), and never add `aspf=s` (Stripe doesn't support it).

Quarantine sends mail that claims to be from @unspool.cc but isn't signed by us to spam. Ours passes: the app sends through Resend, signed with the `resend._domainkey` key, and Supabase's sign-up codes go through Resend's SMTP as `no-reply@unspool.cc`. Stripe receipts come from stripe.com, so they're unaffected (if we set up Stripe's custom email domain, its DNS records make that pass too). Reply to customers as hello@unspool.cc from Resend's inbox, or from Gmail only if "Send mail as" uses `smtp.resend.com`. Never delete the `resend._domainkey` record.

## 2. Apple Mail: Branded Mail in Apple Business

Free. Apple Business Connect became Apple Business (business.apple.com) on 14 April 2026. The logo shows in Mail on iPhone (when its language is English, Portuguese, French, Italian, German, Spanish or Simplified Chinese) and in iCloud Mail on the web; Apple doesn't list iPad or Mac.

1. Sign up at business.apple.com (about 15 minutes): your legal name, a phone number, and an email address that has never been an Apple Account (a new @unspool.cc address works: Resend receives every address on the domain).
2. Settings → Organization → Verify Now. Apple wants two of: an EIN or D-U-N-S number, the domain TXT record (step 4), an App Store app, or a document such as a business licence or utility bill. Up to 5 business days; must be done within 60 days of signing up.
3. Brands → Brand Profiles → Add a Brand → single brand: name **Unspool**, country, category, website **https://www.unspool.cc**, owned, logo `unspool-1024.png` (check the square and circle previews), Send for Review. Up to 5 business days.
4. Once DMARC is at quarantine: Brands → Branded Mail → Set Up Branded Mail → Unspool → add the domain **unspool.cc** (covers every address on it) → Copy the TXT record → add it at Namecheap (Host as Apple gives it without ".unspool.cc", usually `@`; Type TXT; value exactly as given, usually `apple-domain-verification=…`) → wait about 30 minutes → Verify → Done. Apple gives 14 calendar days, then you start again. Keep the record for good.
5. Apple reviews it (up to 7 business days). Check on an iPhone set to English, in the Mail app, and on icloud.com.

## 3. Gmail

### a. Free: a Google Account for the sending address

Google's help says your Google Account photo "can appear next to your name" when you send email. Google doesn't say whether that holds for mail sent through another service such as Resend; others report it does when the mail passes DKIM, after one to three days. Try it:

1. In a private browser window, create a Google Account → For my personal use → "Use your existing email" → `hello@unspool.cc`. Google emails a code to that address (it arrives in Resend).
2. myaccount.google.com → Personal info → Profile picture → upload `unspool-1024.png`; under "Choose what others see", make it visible to Anyone.
3. A few days later, send an Unspool email to a Gmail address and look.

It covers only that exact address. Sign-up codes come from `no-reply@unspool.cc`: do the same for it, or set Supabase's Sender email to `hello@unspool.cc`.

### b. The real logo: BIMI with a certificate

Gmail shows a BIMI logo only with a certificate; a record without one shows nothing. Both kinds are yearly, per domain, and need DMARC at quarantine with pct=100 and identity checks (notarised ID or a video call).

- **Common Mark Certificate (CMC):** no trademark, but the logo must have been on unspool.cc at least 12 months before the check, proven on archive.org. Our logo dates from October 2026, so not before about October 2027, and later if archive.org's first copy showing the logo is later. Save https://www.unspool.cc at web.archive.org/save so a dated copy exists. Logo only, no checkmark; not documented for Apple Mail.
- **Verified Mark Certificate (VMC):** the logo must be a registered trademark at an accepted office (USPTO, UK IPO, EUIPO and 14 others). USPTO: $350 per class, about 10 months on average. UK IPO: £205 online for one class, about 3 to 4 months if nobody objects, but it needs a UK address for service. Gmail adds a blue checkmark, and Apple Mail shows VMC-backed BIMI logos where the recipient's provider checks them.
- Sellers (17 Dec 2026): SSL.com (VMC $1,275-1,500 a year, CMC $977.50-1,150), GlobalSign (VMC from $1,450, CMC from $1,035), DigiCert (about $1,750 VMC, $1,420 CMC), Sectigo (VMC from $1,350, CMC from $990; not on the BIMI Group's issuer list, so ask who issues it). Resellers list CMCs from about $650 a year and VMCs from about $780. Entrust stopped issuing in May 2025.
- With a certificate: put its `.pem` on the site and its URL in the BIMI record as `a=`.

## 4. Fastmail, Yahoo and AOL: BIMI without a certificate

Free once DMARC is at quarantine. Add at Namecheap:

| Host | Type | Value |
| --- | --- | --- |
| `default._bimi` | TXT | `v=BIMI1; l=https://www.unspool.cc/bimi/unspool.svg;` |

Fastmail shows it. Yahoo and AOL show it only for bulk mail with "sufficient reputation and engagement", so maybe not at our volume.
