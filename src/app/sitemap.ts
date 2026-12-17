import type { MetadataRoute } from "next";
import { getSeoCatalog, siteUrl } from "@/lib/store/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories } = await getSeoCatalog();
  const newest = products.reduce<string | undefined>((max, p) => (!max || p.updatedAt > max ? p.updatedAt : max), undefined);

  return [
    { url: siteUrl("/"), lastModified: newest, changeFrequency: "weekly", priority: 1 },
    { url: siteUrl("/products"), lastModified: newest, changeFrequency: "daily", priority: 0.9 },
    ...categories.map((c) => ({ url: siteUrl(`/categories/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: siteUrl(`/products/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: p.image ? [p.image] : undefined,
    })),
    { url: siteUrl("/track"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
