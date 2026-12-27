"use client";

import Link from "next/link";
import { estilos } from "@/app/estilos";
import { calcularCarrito, CANTIDAD_MAXIMA, type ProductoCarrito } from "@/lib/carrito";
import { mostrarPrecio } from "@/lib/precios";
import { cambiarCantidad, useRenglones } from "@/lib/usar-carrito";

const prendas = (n: number) => `${n} ${n === 1 ? "prenda" : "prendas"}`;

export function Carrito({ catalogo, ofreceEnvios }: { catalogo: ProductoCarrito[]; ofreceEnvios: boolean }) {
  const renglones = useRenglones();
  const c = calcularCarrito(renglones, catalogo);

  if (!renglones.length)
    return (
      <div className="flex flex-col items-start gap-5 px-4">
        <p>Todavía no agregaste nada.</p>
        <Link href="/ropa" className={estilos.principal}>Ver toda la ropa</Link>
      </div>
    );

  return (
    <>
      {c.noDisponibles.length > 0 && (
        <ul className="flex flex-col gap-3 px-4">
          {c.noDisponibles.map(({ renglon: r, nombre }) => (
            <li key={`${r.productoId}${r.color}${r.talle}`} className={`${estilos.error} flex items-center justify-between gap-4`}>
              <span>{nombre ?? "Una prenda"} ({r.color.toLowerCase()}, talle {r.talle}) ya no está disponible.</span>
              <button type="button" className="py-2 underline" onClick={() => cambiarCantidad(r, 0)}>Quitar</button>
            </li>
          ))}
        </ul>
      )}

      <ul className="flex flex-col gap-6">
        {c.productos.map((g) => (
          <li key={g.producto.id} className="flex flex-col gap-4">
            <ul className="flex flex-col gap-6 px-4">
              {g.renglones.map((r) => {
                const detalle = `${g.producto.nombre}, ${r.color.toLowerCase()}, talle ${r.talle}`;
                return (
                  <li key={`${r.color}${r.talle}`} className="flex gap-4">
                    <Link href={`/producto/${g.producto.slug}`} tabIndex={-1} aria-hidden className="h-32 w-25 shrink-0 overflow-hidden bg-niebla">
                      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la miniatura optimizada */}
                      {g.producto.foto && <img src={g.producto.foto} alt="" className="size-full object-cover" />}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <Link href={`/producto/${g.producto.slug}`} className="font-semibold break-words hover:underline">{g.producto.nombre}</Link>
                      <p className="text-sm text-tinta-suave">{r.color}, talle {r.talle}</p>
                      <p className="text-[19px] leading-6 font-semibold">
                        {mostrarPrecio(g.unitario * r.cantidad)}
                        {r.cantidad > 1 && <span className="text-sm font-normal text-tinta-suave"> {mostrarPrecio(g.unitario)} cada una</span>}
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex h-12 items-center rounded-lg border-[1.5px] border-linea font-semibold">
                          <button type="button" aria-label={`Restar una: ${detalle}`} className="size-11" onClick={() => cambiarCantidad(r, r.cantidad - 1)}>−</button>
                          <span className="min-w-8 text-center" aria-live="polite" aria-label={prendas(r.cantidad)}>{r.cantidad}</span>
                          <button type="button" aria-label={`Sumar una: ${detalle}`} className="size-11 disabled:opacity-40" disabled={r.cantidad >= CANTIDAD_MAXIMA} onClick={() => cambiarCantidad(r, r.cantidad + 1)}>+</button>
                        </div>
                        <button type="button" aria-label={`Quitar ${detalle}`} className="py-2 underline" onClick={() => cambiarCantidad(r, 0)}>Quitar</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {g.faltan !== null && (
              <div className="flex flex-col gap-3 bg-benteveo p-4 md:mx-4 md:rounded-lg">
                <div>
                  <p className="text-[19px] leading-6 font-semibold">Sumá {prendas(g.faltan)} más de {g.producto.nombre} y pagás por mayor</p>
                  <p>Cada una pasa de {mostrarPrecio(g.unitario)} a {mostrarPrecio(g.porMayor)}. Podés mezclar talles y colores.</p>
                </div>
                {g.producto.minimoMayorista <= 12 && (
                  <div aria-hidden className="flex gap-1.5">
                    {Array.from({ length: g.producto.minimoMayorista }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < g.cantidad ? "bg-tinta" : "bg-blanco"}`} />)}
                  </div>
                )}
              </div>
            )}
            {g.faltanParaMinimo !== null && (
              <p role="status" className={`${estilos.error} mx-4`}>
                {g.producto.nombre} se vende desde {g.producto.minimoMayorista} prendas. Sumá {prendas(g.faltanParaMinimo)} más para poder comprar, mezclando talles y colores si querés.
              </p>
            )}
            {g.esPorMayor && g.producto.minorista !== null && <p className="mx-4 rounded-lg bg-niebla px-4 py-3 font-semibold">{g.producto.nombre} ya tiene precio por mayor.</p>}
          </li>
        ))}
      </ul>

      {c.cantidad > 0 && (
        <div className="flex flex-col gap-3 px-4 pt-2">
          <p className="flex flex-wrap justify-between gap-x-4 text-[19px] leading-6 font-semibold"><span>Total ({prendas(c.cantidad)})</span><span>{mostrarPrecio(c.total)}</span></p>
          <p className="text-sm text-tinta-suave">{ofreceEnvios ? "El envío se calcula en el próximo paso." : "La entrega la coordinamos por WhatsApp después de la compra."}</p>
          {c.faltaMinimo
            ? <p className="font-semibold">Para comprar, completá el mínimo o quitá esa prenda.</p>
            : <Link href="/comprar" className={estilos.principal}>Comprar</Link>}
          <Link href="/ropa" className={estilos.secundario}>Seguir mirando</Link>
        </div>
      )}
    </>
  );
}
