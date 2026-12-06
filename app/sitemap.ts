import type { MetadataRoute } from "next";

const SITE = "https://uit-virtualcampus.com";

// The pages search engines should list. Only public ones: everything else
// needs sign-in. "/" itself just redirects to /login, so it isn't listed.
// No lastModified: a build date would claim the pages change on every deploy.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/login`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE}/signup`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
