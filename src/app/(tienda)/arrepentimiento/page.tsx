import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Botón de arrepentimiento",
  description: "Cancelá tu compra dentro de los 10 días.",
  alternates: { canonical: "/arrepentimiento" },
};

export default function PaginaArrepentimiento() {
  return (
    <PaginaTexto titulo="Botón de arrepentimiento" mensaje="Hola, quiero arrepentirme de mi compra. Mi nombre es: " boton="Pedir la cancelación">
      <p>Podés cancelar una compra hecha por internet dentro de los 10 días corridos desde que la recibiste o desde que la confirmaste, lo último que haya pasado. No tenés que explicar el motivo ni pagar nada por la devolución.</p>
      <p>Escribinos con tu nombre y qué compraste, y te respondemos cómo sigue.</p>
    </PaginaTexto>
  );
}
