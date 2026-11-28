import { supabaseConfigured } from "@/lib/config";
import { json, notConfigured } from "@/lib/http";
import { pushPublicKey } from "@/lib/push";

export const dynamic = "force-dynamic";

/** The public half of the site's push key, for the browser to subscribe with. */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  return json({ key: await pushPublicKey() });
}
