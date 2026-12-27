"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { mostrarPrecio, type Precios } from "@/lib/precios";
import { estilos } from "@/app/estilos";
import { Interruptor } from "../../interruptor";
import { cambiarVisible } from "./acciones";
import { EditarPrecio } from "./editar-precio";

const SIN_CONEXION = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";

export function FilaProducto(p: Precios & {
  id: string; nombre: string; categoria: string; foto: string | null; visible: boolean;
}) {
  const [visible, setVisible] = useState(p.visible);
  const [error, setError] = useState("");
  const [preciosGuardados, setPreciosGuardados] = useState(false);
  const [ocupado, empezar] = useTransition();

  function alternar(nuevo: boolean) {
    setVisible(nuevo);
    setError("");
    setPreciosGuardados(false);
    empezar(async () => {
      let problema: string | null = SIN_CONEXION;
      try {
        problema = (await cambiarVisible(p.id, nuevo)).error;
      } catch {}
      if (problema) {
        setVisible(!nuevo);
        setError(problema);
      }
    });
  }

  return (
    <li className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-b border-linea py-4 lg:grid-cols-[1fr_110px_110px_120px_250px] lg:gap-x-6 lg:py-3.5">
      <div className="col-span-2 flex items-center gap-4 lg:col-span-1">
        <div className="h-17 w-14 shrink-0 overflow-hidden bg-niebla">
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la miniatura optimizada */}
          {p.foto && <img src={p.foto} alt="" width={56} height={68} loading="lazy" className="size-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{p.nombre}</p>
          <p className="text-sm text-tinta-suave">
            {p.categoria}{p.oferta !== null && `, en oferta a ${mostrarPrecio(p.oferta)}`}{!visible && ", oculto"}
          </p>
        </div>
      </div>
      <Precio etiqueta="Por menor" valor={p.minorista} />
      <Precio etiqueta="Por mayor" valor={p.mayorista} />
      <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
        <Interruptor encendido={visible} nombre={`${p.nombre} se ve en la tienda`} alCambiar={alternar} ocupado={ocupado} />
        <span aria-hidden className="text-sm lg:hidden">{visible ? "Se ve en la tienda" : "Oculto"}</span>
      </div>
      <div className="col-span-2 flex gap-3 *:grow lg:col-span-1">
        <EditarPrecio
          id={p.id} nombre={p.nombre} precios={{ minorista: p.minorista, mayorista: p.mayorista, oferta: p.oferta }}
          alGuardar={() => { setError(""); setPreciosGuardados(true); }}
        />
        <Link href={`/panel/productos/${p.id}`} aria-label={`Editar ${p.nombre}`} className={`${estilos.secundario} h-12 px-4`}>Editar</Link>
      </div>
      <p role="status" className="col-span-full text-sm font-semibold text-tinta-suave empty:hidden">{preciosGuardados && "Precios guardados."}</p>
      <p role="alert" className="col-span-full text-sm font-semibold empty:hidden">{error}</p>
    </li>
  );
}

function Precio({ etiqueta, valor }: { etiqueta: string; valor: number | null }) {
  return (
    <p>
      <span className="block text-sm text-tinta-suave lg:sr-only">{etiqueta} </span>
      {valor === null ? <span className="text-tinta-suave">No se vende</span> : <span className="font-semibold">{mostrarPrecio(valor)}</span>}
    </p>
  );
}
