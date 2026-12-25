import Link from "next/link";
import { estilos } from "@/app/estilos";
import { linkWhatsapp } from "@/lib/sitio";
import { leerTienda } from "@/lib/tienda";
import { BolsaCarrito } from "./bolsa-carrito";
import { Menu } from "./menu";

const PAGINAS = [
  { href: "/como-comprar", texto: "Cómo comprar" },
  { href: "/envios", texto: "Envíos" },
  { href: "/cambios", texto: "Cambios" },
  { href: "/guia-de-talles", texto: "Guía de talles" },
  { href: "/contacto", texto: "Contacto" },
  { href: "/arrepentimiento", texto: "Botón de arrepentimiento" },
];

// Los cambios del panel se ven enseguida; esto cubre cualquier aviso que se pierda.
export const revalidate = 86400;

export default async function LayoutTienda({ children }: { children: React.ReactNode }) {
  const { categorias } = await leerTienda();
  const ropa = [{ href: "/ropa", texto: "Toda la ropa" }, ...categorias.map((c) => ({ href: `/ropa/${c.slug}`, texto: c.nombre }))];
  const whatsapp = linkWhatsapp("Hola, tengo una duda con un talle.");
  return (
    <div className="flex min-h-svh flex-col">
      <header className="grid h-16 grid-cols-[1fr_auto_1fr] items-center px-4 md:h-20 lg:px-24">
        <Menu ropa={ropa} paginas={PAGINAS} />
        <Link href="/" className="text-[34px] leading-none font-bold tracking-tight" aria-label="ave, ir al inicio">ave</Link>
        <BolsaCarrito />
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-tinta px-4 py-10 text-blanco lg:px-24 lg:py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 md:flex-row md:justify-between">
          <div className="flex flex-col items-stretch gap-7 md:items-start">
            <p className="max-w-xs text-[28px] leading-8 font-bold tracking-tight">¿Dudas con un talle? Escribinos.</p>
            {whatsapp && <a href={whatsapp} target="_blank" rel="noopener" className={`${estilos.secundario} text-tinta focus-visible:outline-blanco`}>Escribir por WhatsApp</a>}
          </div>
          <ul className="grid gap-x-12 md:grid-cols-2">
            {PAGINAS.map((p) => <li key={p.href}><Link href={p.href} className="inline-block py-1.5 hover:underline focus-visible:outline-blanco">{p.texto}</Link></li>)}
          </ul>
        </div>
      </footer>
    </div>
  );
}
