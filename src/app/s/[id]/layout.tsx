import { notFound } from "next/navigation";

/** Spool ids are UUIDs, plus the public demo. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turns a broken spool link away before anything is sent, so it gets a real 404. The page checks the id too, but it
 * sits inside this segment's loading.tsx: its spinner starts the response first, and the status was already 200.
 */
export default async function SpoolLayout({ children, params }: LayoutProps<"/s/[id]">) {
  const { id } = await params;
  if (id !== "demo" && !UUID.test(id)) notFound();
  return children;
}
