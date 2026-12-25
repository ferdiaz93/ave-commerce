import type { Metadata } from "next";
import { PaginaTexto } from "../texto";

export const metadata: Metadata = {
  title: "Guía de talles",
  description: "Cómo elegir tu talle.",
  alternates: { canonical: "/guia-de-talles" },
};

export default function PaginaGuiaDeTalles() {
  return (
    <PaginaTexto titulo="Guía de talles" mensaje="Hola, quiero saber qué talle me queda. Mis medidas son: " boton="Preguntar por mi talle">
      <p>Medite con un centímetro sobre ropa fina, sin ajustar.</p>
      <h2>Busto o pecho</h2>
      <p>Por la parte más ancha, con los brazos relajados.</p>
      <h2>Cintura</h2>
      <p>Por la parte más angosta, un poco arriba del ombligo.</p>
      <h2>Cadera</h2>
      <p>Por la parte más ancha, con los pies juntos.</p>
      <p>Mandanos tus medidas y la prenda que te gustó, y te decimos qué talle te conviene.</p>
    </PaginaTexto>
  );
}
