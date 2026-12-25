import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Cambios",
  description: "Cómo pedir un cambio de talle o de prenda.",
  alternates: { canonical: "/cambios" },
};

export default function PaginaCambios() {
  return (
    <PaginaTexto titulo="Cambios" mensaje="Hola, quiero hacer un cambio." boton="Pedir un cambio">
      <p>Si el talle no te quedó bien o la prenda tiene una falla, escribinos por WhatsApp con tu nombre y qué compraste. Lo resolvemos con vos.</p>
      <p>Si preferís devolver la compra, tenés 10 días corridos desde que la recibiste. Podés pedirlo con el botón de arrepentimiento, al pie de la página.</p>
    </PaginaTexto>
  );
}
