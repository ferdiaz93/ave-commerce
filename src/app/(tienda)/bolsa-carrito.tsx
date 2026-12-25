"use client";

import Link from "next/link";
import { useRenglones } from "@/lib/usar-carrito";
import { Trazo } from "./menu";

export function BolsaCarrito() {
  const cantidad = useRenglones().reduce((n, r) => n + r.cantidad, 0);
  return (
    <Link href="/carrito" aria-label={cantidad ? `Carrito, ${cantidad} ${cantidad === 1 ? "prenda" : "prendas"}` : "Carrito vacío"} className="relative -mr-3 flex size-12 items-center justify-center justify-self-end">
      <Trazo d="M5 8H19L20 21H4L5 8ZM9 8V6A3 3 0 0 1 15 6V8" />
      {cantidad > 0 && <span className="absolute top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-benteveo px-1 text-xs font-bold">{cantidad}</span>}
    </Link>
  );
}
