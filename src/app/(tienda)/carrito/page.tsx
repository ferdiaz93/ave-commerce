import type { Metadata } from "next";
import { ofreceEnvios } from "@/lib/cotizacion";
import { leerTienda, paraCarrito } from "@/lib/tienda";
import { Carrito } from "./carrito";

export const metadata: Metadata = { title: "Tu carrito", robots: { index: false } };

export default async function PaginaCarrito() {
  // Los precios salen siempre de acá, no de lo que quedó guardado en el navegador.
  const [{ productos }, envios] = await Promise.all([leerTienda(), ofreceEnvios()]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pt-4 pb-14 md:pt-8">
      <h1 className="px-4 text-[28px] leading-8 font-bold tracking-tight">Tu carrito</h1>
      <Carrito catalogo={productos.map(paraCarrito)} ofreceEnvios={envios} />
    </div>
  );
}
