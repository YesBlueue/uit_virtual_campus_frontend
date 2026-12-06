import type { MetadataRoute } from "next";

const SITE = "https://uit-virtualcampus.com";

// Search engines: index the public pages, skip the ones behind sign-in (a
// crawler only ever sees their redirect to /login). This is a request to
// well-behaved crawlers, not access control; sign-in is what protects them.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/student/"],
    },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
