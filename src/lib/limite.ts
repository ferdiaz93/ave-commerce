import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Limite = { limit(o: { key: string }): Promise<{ success: boolean }> };

/** Frena a quien manda muchos pedidos seguidos. Fuera de Cloudflare no limita. */
export async function demasiadosIntentos(request: Request) {
  try {
    const limite = (getCloudflareContext().env as { LIMITE_PEDIDOS?: Limite }).LIMITE_PEDIDOS;
    if (!limite) return false;
    return !(await limite.limit({ key: request.headers.get("cf-connecting-ip") ?? "sin-ip" })).success;
  } catch {
    return false;
  }
}
