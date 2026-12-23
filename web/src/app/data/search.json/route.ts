import { buildSearchIndex } from "@/lib/searchIndex";

export const dynamic = "force-static";
/** /data/search.json, written once at build time. */
export const GET = () => Response.json(buildSearchIndex());
