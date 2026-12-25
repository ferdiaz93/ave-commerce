import "server-only";
import { mercadoPagoListo } from "./mercado-pago";
import type { MedioPago } from "./pedido";
import { entornoSupabase } from "./supabase/entorno";
import { base } from "./supabase/servicio";

export type Transferencia = { alias: string; titular: string | null };
type Guardada = { transferencia_alias: string | null; transferencia_titular: string | null };

/** Hasta que se guarda por primera vez desde el panel, valen los datos del entorno. */
export function elegirTransferencia(g: Guardada | undefined): Transferencia | null {
  const [alias, titular] = g && g.transferencia_alias !== null
    ? [g.transferencia_alias, g.transferencia_titular]
    : [process.env.TRANSFERENCIA_ALIAS, process.env.TRANSFERENCIA_TITULAR];
  return alias ? { alias, titular: titular || null } : null;
}

/** Con "enCache", la página se puede guardar armada; se rehace al cambiar los ajustes. */
export async function datosTransferencia(enCache = false) {
  if (!process.env.SUPABASE_SECRET_KEY) return elegirTransferencia(undefined);
  const r = await base("GET", "configuracion?select=transferencia_alias,transferencia_titular", undefined, "minimal", enCache ? {} : undefined);
  return elegirTransferencia(((await r.json()) as Guardada[])[0]);
}

export async function mediosDePago(enCache = false): Promise<MedioPago[]> {
  const medios: MedioPago[] = [];
  if (mercadoPagoListo()) medios.push("mercado_pago");
  if (await datosTransferencia(enCache)) medios.push("transferencia");
  return medios;
}

/** Consulta anónima, como la del catálogo, para que el inicio salga de caché. */
export async function leerBanner() {
  const { url, clave } = entornoSupabase();
  const r = await fetch(`${url.replace(/\/$/, "")}/rest/v1/configuracion?select=banner_titulo,banner_foto`, { headers: { apikey: clave } });
  if (!r.ok) throw new Error(`No se pudo leer el banner (${r.status}).`);
  const [b] = (await r.json()) as { banner_titulo: string; banner_foto: string | null }[];
  return { titulo: b.banner_titulo, foto: b.banner_foto };
}
