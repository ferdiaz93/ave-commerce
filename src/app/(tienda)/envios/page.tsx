import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Envíos",
  description: "Cómo coordinamos la entrega de tu pedido.",
  alternates: { canonical: "/envios" },
};

export default function PaginaEnvios() {
  return (
    <PaginaTexto titulo="Envíos" mensaje="Hola, quiero consultar por la entrega." boton="Consultar por la entrega">
      <p>La entrega la coordinamos por WhatsApp cuando confirmamos el pedido.</p>
      <p>Si querés saber si llegamos a tu zona y cuánto cuesta, escribinos antes de comprar.</p>
    </PaginaTexto>
  );
}
