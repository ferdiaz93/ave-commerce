import "server-only";
import type { Cotizacion, Paquete, Sucursal } from "./envio";

// Manual: https://www.correoargentino.com.ar/MiCorreo/public/img/pag/Correo%20Argentino%20-%20API%20MiCorreo.pdf
// La dirección se puede cambiar para usar el ambiente de prueba de Correo o un servicio simulado.
const api = () => process.env.MICORREO_API || "https://api.correoargentino.com.ar/micorreo/v1";
// Hay un cliente esperando: si Correo tarda más, el envío se coordina.
const ESPERA_MAXIMA = 6000;

/** Interruptor general de los envíos, en la tienda y en el panel. Apagado, todo se coordina por WhatsApp. */
export const enviosHabilitados = () => process.env.ENVIOS_HABILITADOS?.trim() === "true";

export const miCorreoListo = () =>
  enviosHabilitados() && Boolean(process.env.MICORREO_USUARIO && process.env.MICORREO_CLAVE && process.env.MICORREO_CLIENTE);

/** El permiso dura unas horas. Se reutiliza mientras esta copia del servidor siga viva. */
let permiso: { token: string; vence: number } | null = null;

async function pedirPermiso() {
  if (permiso && permiso.vence > Date.now() + 60_000) return permiso.token;
  const clave = Buffer.from(`${process.env.MICORREO_USUARIO}:${process.env.MICORREO_CLAVE}`).toString("base64");
  const r = await fetch(`${api()}/token`, {
    method: "POST", cache: "no-store", headers: { authorization: `Basic ${clave}` }, signal: AbortSignal.timeout(ESPERA_MAXIMA),
  });
  if (!r.ok) throw new Error(`MiCorreo no aceptó el usuario y la clave de la API (${r.status}).`);
  const { token, expires } = (await r.json()) as { token?: string; expires?: string };
  if (!token) throw new Error("MiCorreo no devolvió el permiso.");
  // "2026-12-25 21:16:20", en hora argentina. Si no se entiende, se pide uno nuevo cada vez.
  permiso = { token, vence: Date.parse(`${expires?.replace(" ", "T")}-03:00`) || 0 };
  return token;
}

async function consultar(ruta: string, cuerpo?: unknown): Promise<unknown> {
  const mandar = async () => {
    const token = await pedirPermiso();
    return fetch(`${api()}${ruta}`, {
      method: cuerpo ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(ESPERA_MAXIMA),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  };
  let r = await mandar();
  if (r.status === 401) {
    // El permiso guardado dejó de valer antes de tiempo.
    permiso = null;
    r = await mandar();
  }
  if (!r.ok) throw new Error(`MiCorreo respondió ${r.status} en ${ruta.split("?")[0]}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

/** Precio más bajo a domicilio y a sucursal, en pesos enteros. Lo que Correo no ofrezca, no aparece. */
export async function cotizar(e: { origen: string; destino: string; gramos: number; paquete: Paquete }): Promise<Cotizacion[]> {
  const { rates } = (await consultar("/rates", {
    customerId: process.env.MICORREO_CLIENTE, postalCodeOrigin: e.origen, postalCodeDestination: e.destino,
    dimensions: { weight: e.gramos, height: e.paquete.alto, width: e.paquete.ancho, length: e.paquete.largo },
  })) as { rates?: { deliveredType: string; price: number | string; deliveryTimeMin?: string; deliveryTimeMax?: string }[] };
  if (!Array.isArray(rates)) throw new Error("MiCorreo no devolvió precios.");

  return ([["domicilio", "D"], ["sucursal", "S"]] as const).flatMap(([entrega, tipo]) => {
    const [mejor] = rates
      // Los centavos se redondean para arriba: los pedidos van en pesos enteros.
      .map((r) => ({ ...r, precio: Math.ceil(Number(r.price)) }))
      .filter((r) => r.deliveredType === tipo && Number.isSafeInteger(r.precio) && r.precio > 0)
      .sort((a, b) => a.precio - b.precio);
    if (!mejor) return [];
    const desde = Number(mejor.deliveryTimeMin), hasta = Number(mejor.deliveryTimeMax);
    return [{ entrega, precio: mejor.precio, dias: desde > 0 && hasta >= desde ? { desde, hasta } : null }];
  });
}

type Agencia = {
  code: string; name: string; status?: string; services?: { pickupAvailability?: boolean };
  location?: { address?: { streetName?: string | null; streetNumber?: string | null; locality?: string | null; city?: string | null; postalCode?: string | null } };
};

/** Sucursales de una provincia donde se puede retirar un paquete, ordenadas por localidad. */
export async function traerSucursales(provincia: string): Promise<Sucursal[]> {
  const consulta = new URLSearchParams({ customerId: process.env.MICORREO_CLIENTE!, provinceCode: provincia, services: "pickup_availability" });
  const lista = (await consultar(`/agencies?${consulta}`)) as Agencia[];
  // Una lista vacía también es una falla: todas las provincias tienen sucursales.
  if (!Array.isArray(lista) || !lista.length) throw new Error("MiCorreo no devolvió las sucursales.");
  return lista
    .filter((a) => a.code && a.name && a.status === "ACTIVE" && a.services?.pickupAvailability !== false)
    .map((a) => {
      const d = a.location?.address;
      return {
        codigo: a.code, nombre: a.name, calle: d?.streetName ?? "", numero: d?.streetNumber ?? "",
        ciudad: d?.locality || d?.city || a.name,
        // Viene como "B1842ZAB".
        codigoPostal: d?.postalCode?.match(/\d{4}/)?.[0] ?? "",
      };
    })
    // Sin código postal no se puede cotizar.
    .filter((s) => s.codigoPostal)
    .sort((a, b) => a.ciudad.localeCompare(b.ciudad, "es") || a.nombre.localeCompare(b.nombre, "es"));
}
