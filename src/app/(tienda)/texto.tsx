import { estilos } from "@/app/estilos";
import { linkWhatsapp } from "@/lib/sitio";

/** Página fija de texto, con un botón de WhatsApp al final. */
export function PaginaTexto({ titulo, mensaje, boton, children }: { titulo: string; mensaje: string; boton: string; children: React.ReactNode }) {
  const whatsapp = linkWhatsapp(mensaje);
  return (
    <article className="mx-auto max-w-7xl px-4 pt-4 pb-14 lg:px-24 lg:pt-8">
      <div className="flex max-w-prose flex-col items-start gap-4 [&_h2]:mt-3 [&_h2]:text-[19px] [&_h2]:font-semibold">
        <h1 className="text-[28px] leading-8 font-bold tracking-tight lg:text-4xl">{titulo}</h1>
        {children}
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener" className={`${estilos.principal} mt-4`}>{boton}</a>}
      </div>
    </article>
  );
}
