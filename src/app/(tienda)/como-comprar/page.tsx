import type { Metadata } from "next";
import { ofreceEnvios } from "@/lib/cotizacion";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Cómo comprar",
  description: "Cómo hacer un pedido, por menor o por mayor.",
  alternates: { canonical: "/como-comprar" },
};

export default async function PaginaComoComprar() {
  const envios = await ofreceEnvios();
  return (
    <PaginaTexto titulo="Cómo comprar" mensaje="Hola, quiero hacer una compra y tengo una duda." boton="Escribir por WhatsApp">
      <p>No hace falta crear una cuenta.</p>
      <h2>Elegí las prendas</h2>
      <p>Entrá al producto, elegí color y talle, y agregalo al carrito. Los talles tachados no están disponibles en ese color.</p>
      <h2>Precio por mayor</h2>
      <p>Los productos que se venden por mayor dicen desde cuántas prendas vale ese precio. Se cuentan las prendas de ese producto, y podés mezclar talles y colores. El carrito aplica el precio solo. Algunos se venden únicamente por mayor: para comprarlos hay que llegar a ese mínimo.</p>
      <h2>Pagá</h2>
      <p>Dejás tu nombre, tu celular y tu email, y elegís {envios && "cómo recibirlo y "}cómo pagar: con Mercado Pago o por transferencia. Si transferís, mandanos el comprobante por WhatsApp.</p>
      <h2>Recibí tu pedido</h2>
      <p>{envios ? "Te lo mandamos a tu casa o a una sucursal del correo. Si elegiste coordinar la entrega, te escribimos por WhatsApp cuando se confirma el pago." : "Cuando se confirma el pago te escribimos por WhatsApp para coordinar la entrega."}</p>
    </PaginaTexto>
  );
}
