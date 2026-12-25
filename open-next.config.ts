import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";
import kvTagCache from "@opennextjs/cloudflare/overrides/tag-cache/kv-next-tag-cache";

// Las páginas de la tienda se guardan ya armadas en KV, para gastar menos CPU.
// Cuando algo cambia en el panel, se marcan como vencidas y se arman de nuevo
// en la próxima visita. KV puede tardar hasta un minuto en avisarle a todo el mundo.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: kvTagCache,
  queue: memoryQueue,
  enableCacheInterception: true,
});
