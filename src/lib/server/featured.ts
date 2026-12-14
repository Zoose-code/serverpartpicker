import { cacheLife, cacheTag } from "next/cache";
import { CATALOG_TAG } from "./catalog";
import { getBuildView, listFeaturedBuilds, type BuildSummaryView, type BuildView } from "./builds";

/** Featured builds are read-only seed data, so their evaluated summaries can be cached with the catalogue. */
export async function getFeaturedBuildSummaries(): Promise<BuildSummaryView[]> {
  "use cache";
  cacheTag(CATALOG_TAG, "featured-builds");
  cacheLife("hours");
  return listFeaturedBuilds(null);
}

/** Full evaluated view of a featured (read-only) build, cached with the catalogue. */
export async function getFeaturedBuildView(id: string): Promise<BuildView | null> {
  "use cache";
  cacheTag(CATALOG_TAG, "featured-builds");
  cacheLife("hours");
  const view = await getBuildView(id, null);
  return view?.featured ? view : null;
}
