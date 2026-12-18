import type { MetadataRoute } from "next";
import { SITE_URL } from "@/components/analytics/site";

// Public marketing pages and the demo are crawlable; accounts, documents, the app's own screens and APIs are not
// (those pages also say noindex, for crawlers that ignore robots.txt).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/s/demo", "/r/"],
        disallow: ["/api/", "/auth/", "/owner", "/dev/", "/record/", "/studio", "/library", "/profile", "/feed", "/game", "/reset", "/login", "/s/", "/teams/app", "/teams/join/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
