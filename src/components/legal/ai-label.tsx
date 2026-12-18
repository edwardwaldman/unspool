import Link from "next/link";

// The "made with AI" labels on reels shown to people who didn't make them (EU AI Act Article 50 transparency; what
// each label covers, and what's still missing, is in docs/compliance/ai-content-labelling.md). Plain components with
// no hooks, so a server page or a client component can use them. The wording lives here, so every surface says the
// same thing: a reel's script is written by AI (from a document or, for a typed topic, from web research notes), and
// its voice is synthetic.

/** The short label for a chip on the video itself. */
export const AI_LABEL = "AI-generated";

/**
 * IPTC "digital source type" for a work made of several parts where at least one was made by a trained AI model
 * (here: an AI-written script and an AI voice, played over animated scenes the app draws), as schema.org spells it.
 * https://schema.org/IPTCDigitalSourceEnumeration
 */
export const AI_SOURCE_TYPE = "https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource";
/** The same code in IPTC's own vocabulary, for file metadata (MP4 tags, XMP, C2PA). */
export const IPTC_AI_SOURCE_TYPE = "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia";

/** A chip for the corner of the video frame: visible from the first second the reel is on screen. */
export function AiChip({ className = "" }: { className?: string }) {
  return (
    <span className={className} title="This reel was written by AI and is read by an AI voice" data-testid="ai-chip">
      {AI_LABEL}
    </span>
  );
}

/** The longer note, with a link to what the Terms say about AI-generated reels. */
export function AiNote({ className = "", linkClassName = "underline underline-offset-4 hover:text-ink" }: { className?: string; linkClassName?: string }) {
  return (
    <p className={className} data-testid="ai-note">
      <strong className="font-semibold">Made with AI.</strong> This reel was written by AI and is read by an AI voice, so it can contain mistakes.{" "}
      <Link href="/terms#ai-output" className={linkClassName}>
        About AI reels
      </Link>
    </p>
  );
}

/**
 * A machine-readable label for the page: schema.org JSON-LD saying the video on it is AI-generated. It carries no
 * user content (nothing from the reel or its document), and `<` is escaped anyway, as Next's JSON-LD guide advises.
 * It labels the page, not the media: a file someone saves needs its own marks (see the doc above).
 */
export function AiContentLd() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: "A study reel made with Unspool",
    description: "A short study video whose script was written by AI and whose voiceover is AI-generated.",
    digitalSourceType: AI_SOURCE_TYPE,
    creditText: "Made with AI by Unspool",
    publisher: { "@type": "Organization", name: "Unspool", url: "https://www.unspool.cc" },
  };
  return <script type="application/ld+json" data-testid="ai-content-ld" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}
