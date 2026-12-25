import type { Metadata } from "next";
import { mediosDePago } from "@/lib/pedidos";
import { leerTienda, paraCarrito } from "@/lib/tienda";
import { Comprar } from "./comprar";

export const metadata: Metadata = { title: "Terminar la compra", robots: { index: false } };

export default async function PaginaComprar() {
  const { productos } = await leerTienda();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-4 pb-14 md:pt-8">
      <h1 className="text-[28px] leading-8 font-bold tracking-tight">Terminar la compra</h1>
      <Comprar catalogoInicial={productos.map(paraCarrito)} medios={mediosDePago()} />
    </div>
  );
}
