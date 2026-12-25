import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Sirve las páginas fijas ya generadas, sin volver a renderizarlas, para gastar
// menos CPU. Este caché es de solo lectura: si una página necesita actualizarse
// sin publicar de nuevo (revalidación), hay que pasar a R2 o KV.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
