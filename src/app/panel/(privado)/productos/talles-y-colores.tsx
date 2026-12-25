"use client";

import { useState } from "react";
import { claveVariante, type Color } from "@/lib/producto";
import { estilos } from "../../estilos";

type Parte = { talles?: string[]; colores?: Color[]; noHay?: string[] };
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function TallesYColores({ talles, colores, noHay, alCambiar }: {
  talles: string[]; colores: Color[]; noHay: string[]; alCambiar: (p: Parte) => void;
}) {
  const [talle, setTalle] = useState("");
  const [color, setColor] = useState<Color>({ nombre: "", hex: "#1B2A41" });
  const talleRepetido = talles.some((t) => igual(t, talle));
  const colorRepetido = colores.some((c) => igual(c.nombre, color.nombre));

  function agregarTalle() {
    if (!talle.trim() || talleRepetido) return;
    alCambiar({ talles: [...talles, talle.trim()] });
    setTalle("");
  }
  function agregarColor() {
    if (!color.nombre.trim() || colorRepetido) return;
    alCambiar({ colores: [...colores, { ...color, nombre: color.nombre.trim() }] });
    setColor({ ...color, nombre: "" });
  }
  const alEnter = (f: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      f();
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className={estilos.subtitulo}>Talles y colores</h2>
        <p className="text-tinta-suave">Tocá cada talle para marcar si hay o no hay. Lo que no hay aparece tachado en la tienda.</p>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Talles</h3>
        <ul className="flex flex-wrap gap-2">
          {talles.map((t) => (
            <li key={t} className="flex h-11 items-center rounded-full border-[1.5px] border-linea pl-4 font-semibold">
              {t}
              <button type="button" aria-label={`Quitar el talle ${t}`} className="flex size-11 items-center justify-center text-xl" onClick={() => alCambiar({ talles: talles.filter((x) => x !== t), noHay: noHay.filter((k) => JSON.parse(k)[1] !== t) })}>×</button>
            </li>
          ))}
        </ul>
        <div className="flex max-w-md gap-2">
          <input aria-label="Talle nuevo" placeholder="Otro talle, por ejemplo XXL" maxLength={20} className={estilos.campo} value={talle} onChange={(e) => setTalle(e.target.value)} onKeyDown={alEnter(agregarTalle)} />
          <button type="button" className={estilos.secundario} disabled={!talle.trim() || talleRepetido} onClick={agregarTalle}>Agregar</button>
        </div>
        {talleRepetido && <p role="status" className="text-sm font-semibold">Ese talle ya está.</p>}
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Colores</h3>
        {colores.length === 0 && <p className="text-tinta-suave">Todavía no agregaste colores.</p>}
        <ul className="flex flex-col">
          {colores.map((c) => (
            <li key={c.nombre} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-linea py-4">
              <span className="flex min-w-0 flex-1 items-center gap-3 font-semibold md:w-44 md:flex-none">
                <span aria-hidden className="size-7 shrink-0 rounded-full border border-linea" style={{ background: c.hex }} />
                <span className="min-w-0 break-words">{c.nombre}</span>
              </span>
              <span className="order-last flex w-full flex-wrap gap-2 md:order-none md:w-auto md:flex-1">
                {talles.map((t) => {
                  const clave = claveVariante(c.nombre, t);
                  const hay = !noHay.includes(clave);
                  return (
                    <button
                      key={t} type="button" aria-pressed={hay} aria-label={`${c.nombre}, talle ${t}: ${hay ? "hay" : "no hay"}`}
                      onClick={() => alCambiar({ noHay: hay ? [...noHay, clave] : noHay.filter((k) => k !== clave) })}
                      className={`flex min-w-19 flex-col items-center rounded-lg border-[1.5px] px-3 py-1.5 leading-tight ${hay ? "border-tinta bg-blanco" : "border-linea bg-niebla text-tinta-suave"}`}
                    >
                      <span className={`font-semibold ${hay ? "" : "line-through"}`}>{t}</span>
                      <span className="text-sm">{hay ? "Hay" : "No hay"}</span>
                    </button>
                  );
                })}
              </span>
              <button type="button" className="py-2 underline" aria-label={`Quitar el color ${c.nombre}`} onClick={() => alCambiar({ colores: colores.filter((x) => x !== c), noHay: noHay.filter((k) => JSON.parse(k)[0] !== c.nombre) })}>Quitar</button>
            </li>
          ))}
        </ul>
        <div className="flex max-w-md gap-2">
          <input type="color" aria-label="Tono del color nuevo" className="h-13 w-14 shrink-0 cursor-pointer rounded-lg border border-tinta-suave bg-blanco p-1" value={color.hex} onChange={(e) => setColor({ ...color, hex: e.target.value })} />
          <input aria-label="Nombre del color nuevo" placeholder="Color, por ejemplo Azul" maxLength={40} className={estilos.campo} value={color.nombre} onChange={(e) => setColor({ ...color, nombre: e.target.value })} onKeyDown={alEnter(agregarColor)} />
          <button type="button" className={estilos.secundario} disabled={!color.nombre.trim() || colorRepetido} onClick={agregarColor}>Agregar</button>
        </div>
        {colorRepetido && <p role="status" className="text-sm font-semibold">Ese color ya está.</p>}
      </div>
    </section>
  );
}
