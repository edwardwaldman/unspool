// Writes the "Keep your reels" email to files for a look: node --experimental-strip-types --import ./scripts/lib/ts-register.mjs scripts/free-retention-preview.mts [outDir] [documents]
import { writeFileSync } from "node:fs";
import { deletionDate, retentionLetter } from "../src/lib/free-retention-letter";

const out = process.argv[2] ?? ".";
const documents = Number(process.argv[3] ?? 3);
const mail = retentionLetter({ deleteAt: deletionDate(new Date()), documents, pricingUrl: "https://www.unspool.cc/pricing" });
writeFileSync(`${out}/free-retention.html`, mail.html);
writeFileSync(`${out}/free-retention.txt`, `Subject: ${mail.subject}\n\n${mail.text}`);
console.log(mail.subject, "->", out);
