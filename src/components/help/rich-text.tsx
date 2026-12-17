import Link from "next/link";
import { Fragment } from "react";

const TOKEN = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;

/** Help text with its inline markup: [label](/href) becomes a link, **text** bold (a button or menu name). */
export function RichText({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [, label, href, bold] = m;
    if (bold) {
      out.push(
        <strong key={at} className="font-semibold text-ink">
          {bold}
        </strong>,
      );
    } else if (href.startsWith("/")) {
      out.push(
        <Link key={at} href={href} className="text-thread underline underline-offset-[3px] hover:text-ink">
          {label}
        </Link>,
      );
    } else {
      out.push(
        <a key={at} href={href} className="text-thread underline underline-offset-[3px] hover:text-ink">
          {label}
        </a>,
      );
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <Fragment>{out}</Fragment>;
}
