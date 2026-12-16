import type { MetadataRoute } from "next";

/** Search engines may index the home page and public portfolios only. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/u/"],
      disallow: ["/studio/", "/dashboard", "/settings", "/d/", "/login", "/signup"],
    },
  };
}
