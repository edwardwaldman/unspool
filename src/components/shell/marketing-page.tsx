import Link from "next/link";
import { AuthModal } from "../auth/auth-modal";
import { Toaster } from "../ui/toast";
import { HeaderCta } from "./header-cta";
import { SocialLinks } from "./social-links";
import { Wordmark } from "../ui/icons";

const FOOTER_LINKS = [
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/pricing", "Pricing"],
  ["/about", "How it works"],
  ["/teams", "Teams"],
  ["/game", "Game"],
  ["/learn", "Study topics"],
  ["/pdf-to-video", "PDF to video"],
  ["/notes-to-video", "Notes to video"],
  ["/how-to-study-a-textbook-fast", "How to study a textbook"],
] as const;

/** Scrolling layout for marketing and legal pages. */
export function MarketingPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-paper">
      <header className="mx-auto flex max-w-[1040px] items-center justify-between border-b border-line px-5 py-5">
        <Link href="/">
          <Wordmark size={26} />
        </Link>
        <nav className="flex items-center gap-6 text-[14px] text-muted">
          <Link href="/about" className="hidden hover:text-ink sm:inline">
            How it works
          </Link>
          <Link href="/learn" className="hidden hover:text-ink sm:inline">
            Learn
          </Link>
          <Link href="/studio" className="hidden hover:text-ink sm:inline">
            Studio
          </Link>
          <Link href="/teams" className="hidden hover:text-ink sm:inline">
            Teams
          </Link>
          <HeaderCta />
        </nav>
      </header>
      <main className="mx-auto max-w-[1040px] px-5 pb-24">{children}</main>
      {/* Each link is a 44px-tall row item (they were 20px), so the rows sit closer and the links are easier to hit. */}
      <footer className="mx-auto flex max-w-[1040px] flex-wrap items-center gap-x-6 border-t border-line px-5 py-6 text-[13px] text-muted">
        <span>© {new Date().getFullYear()} Unspool</span>
        {FOOTER_LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-[44px] items-center hover:text-ink">
            {label}
          </Link>
        ))}
        <SocialLinks className="ml-auto" />
      </footer>
      <AuthModal />
      <Toaster />
    </div>
  );
}
