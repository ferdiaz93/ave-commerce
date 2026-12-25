import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Contacto",
  description: "Escribinos por WhatsApp.",
  alternates: { canonical: "/contacto" },
};

export default function PaginaContacto() {
  return (
    <PaginaTexto titulo="Contacto" mensaje="Hola, tengo una consulta." boton="Escribir por WhatsApp">
      <p>Respondemos por WhatsApp: consultas de talles, pedidos por mayor, cambios y entregas.</p>
    </PaginaTexto>
  );
}
