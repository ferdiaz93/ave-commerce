import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Cómo comprar",
  description: "Cómo hacer un pedido, por menor o por mayor.",
  alternates: { canonical: "/como-comprar" },
};

export default function PaginaComoComprar() {
  return (
    <PaginaTexto titulo="Cómo comprar" mensaje="Hola, quiero hacer una compra y tengo una duda." boton="Escribir por WhatsApp">
      <p>No hace falta crear una cuenta.</p>
      <h2>Elegí las prendas</h2>
      <p>Entrá al producto, elegí color y talle, y agregalo al carrito. Los talles tachados no están disponibles en ese color.</p>
      <h2>Precio por mayor</h2>
      <p>Cada producto dice desde cuántas prendas vale el precio por mayor. Se cuentan las prendas de ese producto, y podés mezclar talles y colores. El carrito aplica el precio solo.</p>
      <h2>Pagá</h2>
      <p>Dejás tu nombre, tu celular y tu email, y elegís cómo pagar: con Mercado Pago o por transferencia. Si transferís, mandanos el comprobante por WhatsApp.</p>
      <h2>Recibí tu pedido</h2>
      <p>Cuando se confirma el pago te escribimos por WhatsApp para coordinar la entrega.</p>
    </PaginaTexto>
  );
}
