/**
 * How OpenNext maps Next.js caching onto Cloudflare.
 *
 *   incrementalCache  unstable_cache entries  -> R2   (no egress, 1M writes/month free)
 *   tagCache          revalidateTag() records -> D1   (100k rows written/day free)
 *
 * KV would also work for the data cache, but its free plan allows only 1,000
 * writes a day, and every menu edit writes to the cache.
 */
import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache';
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache';

export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  tagCache: d1NextTagCache,
});
