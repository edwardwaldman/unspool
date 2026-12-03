import { checkUnsubscribe, unsubscribe } from "@/lib/unsubscribe";

export const dynamic = "force-dynamic";

const page = (body: string, status = 200) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unspool emails</title><body style="font:16px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;background:#0f1d18;color:#e9f0e4;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center"><div style="max-width:360px">${body}</div></body>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

/** The link in the email: asks first (mail scanners open links on their own), then the button POSTs. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const e = url.searchParams.get("e"), t = url.searchParams.get("t");
  if (!checkUnsubscribe(e, t)) return page("<p>This unsubscribe link isn't valid.</p>", 400);
  return page(
    `<p style="font-size:20px;margin:0 0 16px">Stop emails from Unspool?</p><form method="post"><input type="hidden" name="e" value="${encodeURIComponent(e!)}"><input type="hidden" name="t" value="${encodeURIComponent(t!)}"><button style="background:#3ddc97;color:#0f1d18;border:0;border-radius:999px;padding:12px 22px;font-size:16px;font-weight:600">Unsubscribe</button></form>`,
  );
}

/** The button above, and mail apps' one-click unsubscribe (RFC 8058: List-Unsubscribe=One-Click in the body). */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const e = (form?.get("e") as string | null) ?? url.searchParams.get("e");
  const t = (form?.get("t") as string | null) ?? url.searchParams.get("t");
  const email = checkUnsubscribe(e ? decodeURIComponent(e) : null, t ? decodeURIComponent(t) : null);
  if (!email) return page("<p>This unsubscribe link isn't valid.</p>", 400);
  await unsubscribe(email);
  return page("<p style=\"font-size:20px;margin:0\">You're unsubscribed.</p><p>You won't get these emails any more. Sign-in codes and receipts still arrive.</p>");
}
