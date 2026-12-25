import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Limite = { limit(o: { key: string }): Promise<{ success: boolean }> };

/** Frena a quien manda muchos pedidos o consultas seguidas. Fuera de Cloudflare no limita. */
export async function demasiadosIntentos(request: Request, cual: "LIMITE_PEDIDOS" | "LIMITE_ENVIOS" = "LIMITE_PEDIDOS") {
  try {
    const limite = (getCloudflareContext().env as Record<string, Limite | undefined>)[cual];
    if (!limite) return false;
    return !(await limite.limit({ key: request.headers.get("cf-connecting-ip") ?? "sin-ip" })).success;
  } catch {
    return false;
  }
}
