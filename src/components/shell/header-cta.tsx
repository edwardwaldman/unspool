"use client";

import Link from "next/link";
import { useSessionUser } from "../auth/use-session";

/**
 * The marketing header's one button. A visitor who has never used Unspool read "Open app" on a website, so it now
 * says what tapping it gets them ("Try it free", the wording the topic and guide pages already use) and goes to the
 * home page's upload. A signed-in account gets "Open Studio" and goes straight there. 44px tall, like the other tap
 * targets on a phone.
 */
export function HeaderCta() {
  const user = useSessionUser();
  return (
    <Link href={user ? "/studio" : "/"} className="btn-primary min-h-[44px] px-4 text-[14px]">
      {user ? "Open Studio" : "Try it free"}
    </Link>
  );
}
