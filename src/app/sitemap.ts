import type { MetadataRoute } from "next";
import { pages, site } from "@/lib/site";

export const dynamic = "force-static";
/** My links is empty for everybody but its owner, so nobody has to find it. */
export default function sitemap(): MetadataRoute.Sitemap {
  return pages.filter(({ href }) => href !== "/links/").map(({ href }) => ({ url: `${site.address}${href}`, changeFrequency: "monthly", priority: href === "/" ? 1 : 0.7 }));
}
