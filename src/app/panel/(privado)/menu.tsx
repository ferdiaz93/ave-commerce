"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SECCIONES = [["/panel", "Inicio"], ["/panel/pedidos", "Pedidos"], ["/panel/productos", "Productos"], ["/panel/ajustes", "Ajustes"]];

export function Menu() {
  const ruta = usePathname();
  return (
    <nav aria-label="Panel" className="order-last flex w-full justify-between gap-1 md:order-none md:w-auto md:flex-1 md:justify-start">
      {SECCIONES.map(([href, texto]) => {
        const activa = href === "/panel" ? ruta === href : ruta.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={activa ? "page" : undefined}
            className={`rounded-lg px-3 py-2.5 font-semibold md:px-4 ${activa ? "bg-celeste" : "hover:underline"}`}>{texto}</Link>
        );
      })}
    </nav>
  );
}
