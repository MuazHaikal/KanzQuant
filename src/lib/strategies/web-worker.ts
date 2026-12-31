import { gzipSync, gunzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import type { Bar } from "./engine";
import { frozenBars } from "./dataset";
import { dataset } from "./spec";
import { work } from "./worker";

// Keep the immutable dataset small enough for the shared Next.js Data Cache.
const compressedBars = unstable_cache(async (version: string) => {
  if (version !== dataset) throw Error("Unknown dataset");
  return gzipSync(JSON.stringify(await frozenBars())).toString("base64");
}, ["strategy-frozen-bars-gzip-v1"], { revalidate: false });

export function workOnWeb(id: string) {
  return work(id, async () => {
    const payload = await compressedBars(dataset);
    return JSON.parse(gunzipSync(Buffer.from(payload, "base64")).toString("utf8")) as Bar[];
  });
}
