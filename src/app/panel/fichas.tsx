"use client";

import { estilos } from "@/app/estilos";

/** Grupo de opciones donde se elige una sola. */
export function Fichas({ nombre, opciones, valor, alCambiar }: {
  nombre: string;
  opciones: { valor: string; texto: string }[];
  valor: string;
  alCambiar: (valor: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <label
          key={o.valor}
          className={`${estilos.ficha} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-tinta ${o.valor === valor ? estilos.fichaElegida : estilos.fichaNormal}`}
        >
          <input type="radio" className="sr-only" name={nombre} checked={o.valor === valor} onChange={() => alCambiar(o.valor)} />
          {o.texto}
        </label>
      ))}
    </div>
  );
}
