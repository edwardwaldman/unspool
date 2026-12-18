import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { seoPageBySlug } from "./pages";

// The link preview for a comparison or use-case page, in the same look as a shared reel's preview
// (src/app/r/[slug]/opengraph-image.tsx): deep forest, the lime thread bar, the mark and wordmark, the brand fonts.
// These routes take no params and read no request data, so Next renders each image once at build time.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

const INK = "#e9f0e4";
const PAPER = "#0f1d18";
const MUTED = "#8ea595";
const THREAD = "#d3f05a";

const font = (f: string) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "brand", "fonts", f));
const MARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="10" width="26" height="5" fill="${INK}"/><rect x="8" y="49" width="26" height="5" fill="${INK}"/><rect x="12" y="15" width="18" height="34" fill="${THREAD}"/><rect x="12" y="23" width="18" height="2" fill="${PAPER}"/><rect x="12" y="31" width="18" height="2" fill="${PAPER}"/><rect x="12" y="39" width="18" height="2" fill="${PAPER}"/><path d="M30 19H46V24" fill="none" stroke="${THREAD}" stroke-width="3"/><rect x="38" y="24" width="18" height="30" fill="${INK}"/><path d="M44 32L52 39L44 46Z" fill="${PAPER}"/></svg>`,
)}`;

/** The image's alt text: the page's heading. */
export const ogAlt = (slug: string) => seoPageBySlug(slug)?.h1 ?? "Unspool";

export async function ogImage(slug: string) {
  const p = seoPageBySlug(slug);
  const heading = p?.h1 ?? "Turn any document into study reels";
  const fit = heading.length > 40 ? 64 : 76;
  const [unbounded, syne, instrument] = await Promise.all([font("Unbounded-700.ttf"), font("Syne-800.ttf"), font("InstrumentSans-500.ttf")]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, fontFamily: "Instrument" }}>
        <div style={{ width: 18, height: "100%", background: THREAD }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 72px 56px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MARK} width={64} height={64} alt="" />
              <div style={{ fontFamily: "Syne", fontSize: 46, letterSpacing: "-0.02em" }}>unspool</div>
            </div>
            {p && <div style={{ display: "flex", border: `2px solid ${MUTED}`, color: MUTED, padding: "8px 22px", fontSize: 24, borderRadius: 999 }}>{p.label}</div>}
          </div>
          <div style={{ display: "flex", fontFamily: "Unbounded", fontSize: fit, lineHeight: 1.08, letterSpacing: "-0.02em", maxWidth: 1020 }}>{heading}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28 }}>
            <div style={{ display: "flex", color: MUTED }}>Short study videos from your own notes, with a quiz in each</div>
            <div style={{ display: "flex", color: THREAD }}>unspool.cc</div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Unbounded", data: unbounded, weight: 700, style: "normal" },
        { name: "Syne", data: syne, weight: 800, style: "normal" },
        { name: "Instrument", data: instrument, weight: 500, style: "normal" },
      ],
    },
  );
}
