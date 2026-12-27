"use client";

import Link from "next/link";
import { useState } from "react";
import { estilos } from "@/app/estilos";
import type { ProductoCarrito } from "@/lib/carrito";
import { mostrarPrecio } from "@/lib/precios";
import { claveVariante, type Color } from "@/lib/producto";
import { agregarAlCarrito } from "@/lib/usar-carrito";

export function Compra({ producto: p, talles, colores, whatsapp }: {
  producto: ProductoCarrito; talles: string[]; colores: Color[]; whatsapp: string | null;
}) {
  const hay = (color: string, talle: string) => p.hay.includes(claveVariante(color, talle));
  const [color, setColor] = useState(() => (colores.find((c) => talles.some((t) => hay(c.nombre, t))) ?? colores[0])?.nombre ?? "");
  const [talle, setTalle] = useState<string | null>(null);
  const [aviso, setAviso] = useState<"falta" | "agregado" | null>(null);

  const faltan = talles.filter((t) => !hay(color, t));
  const agotado = p.hay.length === 0;
  const antes = p.minimoMayorista - 1;
  const lasDos = p.minorista !== null && p.mayorista !== null;

  function elegirColor(nuevo: string) {
    setColor(nuevo);
    if (talle && !hay(nuevo, talle)) setTalle(null);
    setAviso(null);
  }
  function agregar() {
    if (!talle) return setAviso("falta");
    agregarAlCarrito({ productoId: p.id, color, talle });
    setAviso("agregado");
  }

  return (
    <>
      <dl className={`grid overflow-hidden rounded-lg ${lasDos ? "grid-cols-2" : ""}`}>
        {p.minorista !== null && <div className="flex flex-col gap-0.5 bg-niebla p-4">
          <dt className="font-semibold">{lasDos ? "Por menor" : "Precio"}</dt>
          <dd className="text-[28px] leading-8 font-bold tracking-tight">{mostrarPrecio(p.oferta ?? p.minorista)}</dd>
          {p.oferta !== null && <dd className="text-sm"><s><span className="sr-only">Antes </span>{mostrarPrecio(p.minorista)}</s></dd>}
          {lasDos && <dd className="text-sm">{antes === 1 ? "Llevando 1 prenda" : `De 1 a ${antes} prendas`}</dd>}
        </div>}
        {p.mayorista !== null && <div className="flex flex-col gap-0.5 bg-benteveo p-4">
          <dt className="font-semibold">{lasDos ? "Por mayor" : "Solo por mayor"}</dt>
          <dd className="text-[28px] leading-8 font-bold tracking-tight">{mostrarPrecio(p.mayorista)}</dd>
          <dd className="text-sm">Desde {p.minimoMayorista} prendas de este producto{!lasDos && ". Podés mezclar talles y colores"}</dd>
        </div>}
      </dl>

      <fieldset>
        <legend className="mb-3 font-semibold">Color: {color.toLowerCase()}</legend>
        <div className="flex flex-wrap gap-2">
          {colores.map((c) => (
            <label key={c.nombre} title={c.nombre} className={`flex size-12 cursor-pointer items-center justify-center rounded-full border-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-tinta ${c.nombre === color ? "border-tinta" : "border-transparent"}`}>
              <input type="radio" name="color" className="sr-only" checked={c.nombre === color} onChange={() => elegirColor(c.nombre)} aria-label={c.nombre} />
              <span aria-hidden className="size-9 rounded-full border border-linea" style={{ background: c.hex }} />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <p id="titulo-talle" className="font-semibold">{talle ? `Talle: ${talle}` : "Elegí tu talle"}</p>
          <Link href="/guia-de-talles" className="py-1 underline">Ver guía de talles</Link>
        </div>
        <div role="radiogroup" aria-labelledby="titulo-talle" className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-3">
          {talles.map((t) => {
            const disponible = hay(color, t);
            return (
              <label key={t} className={`flex h-12 items-center justify-center rounded-lg border-[1.5px] px-2 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-tinta ${!disponible ? "border-niebla bg-niebla text-tinta-suave line-through" : t === talle ? "cursor-pointer border-tinta bg-tinta text-blanco" : "cursor-pointer border-linea bg-blanco"}`}>
                <input type="radio" name="talle" className="sr-only" disabled={!disponible} checked={t === talle} onChange={() => { setTalle(t); setAviso(null); }} aria-label={disponible ? t : `${t}, no hay`} />
                {t}
              </label>
            );
          })}
        </div>
        {!agotado && faltan.length > 0 && (
          <p className="text-sm text-tinta-suave">
            {faltan.length === 1 ? `El ${faltan[0]} no está disponible` : `Los talles ${faltan.slice(0, -1).join(", ")} y ${faltan.at(-1)} no están disponibles`} en {color.toLowerCase()}.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {agotado ? <p className={estilos.error}>Por ahora no queda ninguna. Escribinos y te avisamos cuando vuelva.</p>
          : <button type="button" className={estilos.principal} onClick={agregar}>Agregar al carrito</button>}
        <div role="status" className="empty:hidden">
          {aviso === "falta" && <p className={estilos.error}>Elegí un talle para agregarlo.</p>}
          {aviso === "agregado" && (
            <p className={`${estilos.aviso} flex flex-wrap justify-between gap-x-4`}>
              <span>Agregaste {color.toLowerCase()}, talle {talle}.{p.minorista === null && ` Se vende desde ${p.minimoMayorista} prendas: podés sumar más en el carrito.`}</span>
              <Link href="/carrito" className="underline">Ver el carrito</Link>
            </p>
          )}
        </div>
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener" className={estilos.secundario}>Consultar por WhatsApp</a>}
      </div>
    </>
  );
}
