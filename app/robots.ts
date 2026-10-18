import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/appUrl";

const appUrl = getAppUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/settings"],
    },
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
