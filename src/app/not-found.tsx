import type { Metadata } from "next";
import Link from "next/link";

// Its own title and link-preview text: without them a 404 took the home page's (the root layout's defaults), so a
// broken link showed up in tabs, history, bookmarks and shared previews as the home page.
const TITLE = "Page not found";
const DESCRIPTION = "That page doesn't exist on Unspool.";
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false, follow: true },
  openGraph: { title: `${TITLE} - Unspool`, description: DESCRIPTION, siteName: "Unspool", type: "website" },
  twitter: { card: "summary", title: `${TITLE} - Unspool`, description: DESCRIPTION },
};

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col justify-center bg-paper px-8 sm:items-center sm:text-center">
      <div className="label">404</div>
      <h1 className="mt-3 font-display text-[35px] leading-none">Nothing to unspool here.</h1>
      <p className="mt-3 text-[15px] text-muted">That page doesn&apos;t exist.</p>
      <Link href="/" className="btn-primary mt-7 self-start px-5 py-2.5 text-[14px] sm:self-center">
        Go home
      </Link>
    </div>
  );
}
