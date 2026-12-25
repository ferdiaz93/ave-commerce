import type { Metadata } from "next";
import { ofreceEnvios } from "@/lib/cotizacion";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Envíos",
  description: "Cómo recibís tu pedido.",
  alternates: { canonical: "/envios" },
};

export default async function PaginaEnvios() {
  if (await ofreceEnvios())
    return (
      <PaginaTexto titulo="Envíos" mensaje="Hola, quiero consultar por la entrega." boton="Consultar por la entrega">
        <p>Mandamos por Correo Argentino, a tu casa o a la sucursal que elijas.</p>
        <p>Para saber cuánto sale, agregá las prendas al carrito y, al comprar, escribí tu código postal. El precio depende del peso y de tu zona, y se paga junto con las prendas.</p>
        <p>Si preferís otra forma de entrega, elegí coordinar por WhatsApp y lo vemos después de la compra. En ese caso el envío no está incluido en el total.</p>
      </PaginaTexto>
    );
  return (
    <PaginaTexto titulo="Envíos" mensaje="Hola, quiero consultar por la entrega." boton="Consultar por la entrega">
      <p>La entrega la coordinamos por WhatsApp cuando confirmamos el pedido.</p>
      <p>Si querés saber si llegamos a tu zona y cuánto cuesta, escribinos antes de comprar.</p>
    </PaginaTexto>
  );
}
