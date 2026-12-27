"use client";

import { useEffect, useId, useRef, useState } from "react";
import { leerPrecio, mostrarPrecio, revisarPrecios, type Precios } from "@/lib/precios";
import { estilos } from "@/app/estilos";
import { guardarPrecios } from "./acciones";

const CAMPOS = [
  { clave: "minorista", etiqueta: "Por menor" },
  { clave: "mayorista", etiqueta: "Por mayor" },
  { clave: "oferta", etiqueta: "Oferta por menor (opcional)" },
] as const;

export function EditarPrecio({ id, nombre, precios, alGuardar }: { id: string; nombre: string; precios: Precios; alGuardar: () => void }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Editar precio de ${nombre}`} className={`${estilos.secundario} h-12 px-4 whitespace-nowrap`} onClick={() => setAbierta(true)}>
        Editar precio
      </button>
      {abierta && <Ventana id={id} nombre={nombre} precios={precios} alCerrar={() => setAbierta(false)} alGuardar={alGuardar} />}
    </>
  );
}

function Ventana({ id, nombre, precios, alCerrar, alGuardar }: {
  id: string; nombre: string; precios: Precios; alCerrar: () => void; alGuardar: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [textos, setTextos] = useState({
    minorista: mostrarPrecio(precios.minorista), mayorista: mostrarPrecio(precios.mayorista),
    oferta: precios.oferta === null ? "" : mostrarPrecio(precios.oferta),
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => ventana.current?.showModal(), []);

  // El navegador puede avisar tarde que se cerró. Por eso no se espera a onClose, que queda para la tecla Escape
  // y se ignora si la ventana ya no está: si no, cerraría la siguiente.
  function cerrar() {
    ventana.current?.close();
    alCerrar();
  }

  async function guardar() {
    const minorista = leerPrecio(textos.minorista), mayorista = leerPrecio(textos.mayorista);
    const oferta = textos.oferta.trim() ? leerPrecio(textos.oferta) : null;
    if (minorista === null || mayorista === null) return setError("Escribí los precios en pesos, sin centavos. Por ejemplo, 38.900.");
    if (textos.oferta.trim() && oferta === null) return setError("Revisá la oferta, o dejala vacía.");
    const nuevos = { minorista, mayorista, oferta };
    const problema = revisarPrecios(nuevos);
    if (problema) return setError(problema);
    setError("");
    setGuardando(true);
    try {
      const r = await guardarPrecios(id, nuevos);
      if (r.error === null) {
        alGuardar();
        return cerrar();
      }
      setError(r.error);
    } catch {
      setError("No se pudo guardar. Revisá tu conexión y probá de nuevo.");
    }
    setGuardando(false);
  }

  return (
    <dialog
      ref={ventana} aria-labelledby={titulo} onClose={(e) => { if (e.currentTarget.isConnected) alCerrar(); }} onCancel={(e) => { if (guardando) e.preventDefault(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-blanco p-6 text-tinta backdrop:bg-tinta/50"
    >
      <form className="flex flex-col gap-5" noValidate onSubmit={(e) => { e.preventDefault(); if (!guardando) void guardar(); }}>
        <div>
          <h2 id={titulo} className={estilos.subtitulo}>Editar precio</h2>
          <p className="break-words text-tinta-suave">{nombre}</p>
        </div>
        {CAMPOS.map(({ clave, etiqueta }) => (
          <label key={clave} className={estilos.etiqueta}>
            {etiqueta}
            <input
              className={estilos.campo} inputMode="numeric" autoComplete="off" readOnly={guardando} value={textos[clave]}
              onFocus={(e) => e.currentTarget.select()} onChange={(e) => setTextos((x) => ({ ...x, [clave]: e.target.value }))}
            />
          </label>
        ))}
        {error && <p role="alert" className={estilos.error}>{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button className={`${estilos.principal} grow`} disabled={guardando}>{guardando ? "Guardando…" : "Guardar precios"}</button>
          <button type="button" className={`${estilos.secundario} grow`} disabled={guardando} onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </dialog>
  );
}
