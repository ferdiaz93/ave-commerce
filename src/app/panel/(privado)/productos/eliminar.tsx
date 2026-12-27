"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { estilos } from "@/app/estilos";
import { eliminarProducto } from "./acciones";

export function Eliminar({ id, nombre, deshabilitado }: { id: string; nombre: string; deshabilitado: boolean }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className="py-2 text-rojo underline disabled:opacity-60" disabled={deshabilitado} onClick={() => setAbierta(true)}>Eliminar producto</button>
      {abierta && <Ventana id={id} nombre={nombre} alCerrar={() => setAbierta(false)} />}
    </>
  );
}

function Ventana({ id, nombre, alCerrar }: { id: string; nombre: string; alCerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const detalle = useId();
  const [eliminando, empezar] = useTransition();
  const [error, setError] = useState("");

  useEffect(() => ventana.current?.showModal(), []);

  function cerrar() {
    ventana.current?.close();
    alCerrar();
  }

  function eliminar() {
    setError("");
    empezar(async () => {
      try {
        setError((await eliminarProducto(id)).error);
      } catch (e) {
        // Si se eliminó, el servidor lleva a la lista, y eso llega como un error que maneja Next.
        unstable_rethrow(e);
        setError("No pudimos confirmar si se eliminó. Revisá tu conexión y fijate en la lista de productos.");
      }
    });
  }

  return (
    <dialog
      ref={ventana} aria-labelledby={titulo} aria-describedby={detalle}
      onClose={(e) => { if (e.currentTarget.isConnected) alCerrar(); }} onCancel={(e) => { if (eliminando) e.preventDefault(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-blanco p-6 text-tinta backdrop:bg-tinta/50"
    >
      <div className="flex flex-col gap-5">
        <h2 id={titulo} className={`${estilos.subtitulo} break-words`}>¿Eliminar {nombre}?</h2>
        <div id={detalle} className="flex flex-col gap-3">
          <p>Se borran también sus fotos y videos. No se puede deshacer.</p>
          <p className="text-tinta-suave">Los pedidos que ya lo incluyen no cambian. Si solo querés dejar de mostrarlo por un tiempo, ocultalo.</p>
        </div>
        {error && <p role="alert" className={estilos.error}>{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={`${estilos.secundario} grow`} disabled={eliminando} onClick={cerrar}>Cancelar</button>
          <button type="button" className={`${estilos.peligro} grow`} disabled={eliminando} onClick={eliminar}>{eliminando ? "Eliminando…" : "Sí, eliminar"}</button>
        </div>
      </div>
    </dialog>
  );
}
