import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Static export: built once into a file at build time.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_URL ? [{ url: SITE_URL, changeFrequency: "weekly", priority: 1 }] : [];
}
