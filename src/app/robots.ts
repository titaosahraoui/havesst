import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/store/catalog";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/cart", "/checkout"] },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
