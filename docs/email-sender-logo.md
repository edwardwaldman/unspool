# The Unspool logo next to our emails in the inbox

The round picture beside a sender in the inbox isn't part of the email: each mail app decides it. Apple Mail shows a
grey building for businesses it has no logo for. Getting the Unspool logo there takes a setting in each provider, all
built on the same email authentication.

Logo files (square, solid background, the mark centred so a round crop keeps all of it):

- `https://www.unspool.cc/bimi/unspool-1024.png`: 1024×1024 PNG, for Apple Business.
- `https://www.unspool.cc/bimi/unspool.svg`: SVG Tiny PS, the format BIMI requires.

## 1. DMARC at "quarantine" (needed by every option below)

At the domain's DNS provider, set **one** TXT record (edit the existing one if there is already a `_dmarc` record; two
DMARC records count as none):

| Name     | Type | Value                                 |
| -------- | ---- | ------------------------------------- |
| `_dmarc` | TXT  | `v=DMARC1; p=quarantine; pct=100;`    |

This tells mail apps to put mail that claims to be from unspool.cc but isn't signed by us in spam. Everything Unspool
sends goes through Resend, which signs it with the `resend._domainkey` DKIM key (verified), so our own mail passes. If
anyone ever sends as an @unspool.cc address from another service, that service needs its own DKIM record for
unspool.cc first, or its mail will land in spam.

## 2. Apple Mail (iPhone, iPad, Mac): Apple Business branded mail

Free. Apple Business Connect is now part of **Apple Business** (business.apple.com):

1. Sign in with an Apple Account and verify the business. Apple may ask for a business address and phone number.
2. Add the brand: name **Unspool**, website **https://www.unspool.cc**, and upload `unspool-1024.png` as the logo.
3. Add the email domain **unspool.cc** and add the TXT record Apple shows at the DNS provider. Apple gives 14 days to
   verify it, then you have to start again.
4. Apple reviews the logo (up to about 7 business days). Apple Mail then shows the logo beside our emails.

## 3. Yahoo, AOL and Fastmail: BIMI

Free once DMARC is at quarantine. Add:

| Name            | Type | Value                                                          |
| --------------- | ---- | -------------------------------------------------------------- |
| `default._bimi` | TXT  | `v=BIMI1; l=https://www.unspool.cc/bimi/unspool.svg; a=;`      |

## 4. Gmail

Gmail uses the same BIMI record, but only shows the logo with a paid yearly certificate for it: a Verified Mark
Certificate (needs a registered trademark) or a Common Mark Certificate (needs the logo to have been in public use for a
year), from a certificate authority such as DigiCert. Its URL then goes in the record's `a=` field.
