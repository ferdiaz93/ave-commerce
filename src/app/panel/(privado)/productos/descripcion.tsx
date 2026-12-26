"use client";

import { useState } from "react";
import { DESCRIPCION_MAXIMA } from "@/lib/producto";
import { estilos } from "@/app/estilos";
import { generarDescripcion } from "./acciones";

export function Descripcion({ valor, alCambiar, iaActiva, nombre, categoria, generando, alGenerar }: {
  valor: string; alCambiar: (v: string) => void; iaActiva: boolean; nombre: string; categoria: string;
  /** Lo guarda el editor, para no dejar guardar a mitad de camino. */
  generando: boolean; alGenerar: (v: boolean) => void;
}) {
  const [error, setError] = useState("");
  // Lo que había antes de generar, para poder volver o pedir otra versión con las mismas palabras.
  const [previo, setPrevio] = useState<{ claves: string; texto: string } | null>(null);
  const sinTocar = previo !== null && valor === previo.texto;

  async function generar() {
    const claves = sinTocar ? previo.claves : valor;
    if (!claves.trim()) return setError("Escribí primero algunas palabras clave.");
    setError("");
    alGenerar(true);
    try {
      const r = await generarDescripcion({ claves, nombre, categoria });
      if (r.error === null) {
        setPrevio({ claves, texto: r.texto });
        alCambiar(r.texto);
      } else setError(r.error);
    } catch {
      setError("No se pudo generar la descripción. Revisá tu conexión y probá de nuevo.");
    }
    alGenerar(false);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <label className={estilos.etiqueta}>
        Descripción
        <textarea
          className={`${estilos.campo} h-auto py-3 read-only:opacity-60`} rows={iaActiva ? 7 : 4} maxLength={DESCRIPCION_MAXIMA}
          readOnly={generando} value={valor} onChange={(e) => alCambiar(e.target.value)}
        />
      </label>
      {iaActiva && (
        <>
          <p>Escribí unas palabras clave, por ejemplo “buzo de frisa, corte amplio, con capucha”, y la IA arma el texto. Revisalo antes de guardar.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={`${estilos.secundario} grow md:grow-0`} disabled={generando} onClick={() => void generar()}>
              {generando ? "Generando…" : sinTocar ? "Generar otra" : "Generar con IA"}
            </button>
            {previo && !generando && (
              <button type="button" className={`${estilos.secundario} grow md:grow-0`} onClick={() => { alCambiar(previo.claves); setPrevio(null); setError(""); }}>
                Volver a lo que escribí
              </button>
            )}
          </div>
          <p role="status" className="sr-only">{generando ? "Generando la descripción" : sinTocar ? "Descripción lista" : ""}</p>
          {error && <p role="alert" className={estilos.error}>{error}</p>}
        </>
      )}
    </div>
  );
}
