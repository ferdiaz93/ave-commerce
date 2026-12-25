"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { leerPrecio, mostrarPrecio, revisarPrecios } from "@/lib/precios";
import { estilos } from "@/app/estilos";
import { Interruptor } from "../../interruptor";
import { cambiarPrecio, cambiarVisible } from "./acciones";

const SIN_CONEXION = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";

export function FilaProducto(p: {
  id: string; nombre: string; categoria: string; foto: string | null; visible: boolean;
  minorista: number; mayorista: number; oferta: number | null;
}) {
  const [precios, setPrecios] = useState({ minorista: p.minorista, mayorista: p.mayorista });
  const [visible, setVisible] = useState(p.visible);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, empezar] = useTransition();

  async function guardar(tipo: "minorista" | "mayorista", valor: number) {
    const problema = revisarPrecios({ ...precios, [tipo]: valor, oferta: p.oferta });
    if (problema) return setMensaje({ texto: problema, error: true }), false;
    try {
      const r = await cambiarPrecio(p.id, tipo, valor);
      if (r.error) return setMensaje({ texto: r.error, error: true }), false;
    } catch {
      return setMensaje({ texto: SIN_CONEXION, error: true }), false;
    }
    setPrecios((x) => ({ ...x, [tipo]: valor }));
    setMensaje({ texto: `Precio guardado: ${mostrarPrecio(valor)}.`, error: false });
    return true;
  }

  function alternar(nuevo: boolean) {
    setVisible(nuevo);
    setMensaje(null);
    empezar(async () => {
      let error: string | null = SIN_CONEXION;
      try {
        error = (await cambiarVisible(p.id, nuevo)).error;
      } catch {}
      if (error) {
        setVisible(!nuevo);
        setMensaje({ texto: error, error: true });
      }
    });
  }

  return (
    <li className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-b border-linea py-4 md:grid-cols-[1fr_140px_140px_120px_100px] md:gap-x-6 md:py-3.5">
      <div className="col-span-2 flex items-center gap-4 md:col-span-1">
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
      <CampoPrecio etiqueta="Por menor" producto={p.nombre} valor={precios.minorista} guardar={(v) => guardar("minorista", v)} avisar={setMensaje} />
      <CampoPrecio etiqueta="Por mayor" producto={p.nombre} valor={precios.mayorista} guardar={(v) => guardar("mayorista", v)} avisar={setMensaje} />
      <div className="flex items-center gap-3">
        <Interruptor encendido={visible} nombre={`${p.nombre} se ve en la tienda`} alCambiar={alternar} ocupado={ocupado} />
        <span aria-hidden className="text-sm md:hidden">{visible ? "Se ve en la tienda" : "Oculto"}</span>
      </div>
      <Link href={`/panel/productos/${p.id}`} aria-label={`Editar ${p.nombre}`} className={`${estilos.secundario} h-12 px-4`}>Editar</Link>
      <p role={mensaje?.error ? "alert" : "status"} className={`col-span-full text-sm font-semibold empty:hidden ${mensaje?.error ? "" : "text-tinta-suave"}`}>{mensaje?.texto}</p>
    </li>
  );
}

function CampoPrecio({ etiqueta, producto, valor, guardar, avisar }: {
  etiqueta: string; producto: string; valor: number;
  guardar: (valor: number) => Promise<boolean>;
  avisar: (m: { texto: string; error: boolean } | null) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mal, setMal] = useState(false);
  const cancelar = useRef(false);

  async function terminar() {
    if (cancelar.current || texto === null) {
      cancelar.current = false;
      setTexto(null);
      setMal(false);
      return;
    }
    const nuevo = leerPrecio(texto);
    if (nuevo === null) {
      setMal(true);
      return avisar({ texto: "Escribí el precio en pesos, sin centavos. Por ejemplo, 38.900.", error: true });
    }
    if (nuevo === valor) {
      setTexto(null);
      setMal(false);
      return avisar(null);
    }
    setGuardando(true);
    const listo = await guardar(nuevo);
    setGuardando(false);
    setMal(!listo);
    if (listo) setTexto(null);
  }

  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-tinta-suave md:sr-only">{etiqueta}<span className="sr-only"> de {producto}</span></span>
      <input
        inputMode="numeric" autoComplete="off" aria-invalid={mal} readOnly={guardando}
        className={`h-12 w-full rounded-lg border bg-blanco px-4 font-semibold ${mal ? "border-2 border-tinta bg-niebla" : "border-tinta-suave"} ${guardando ? "opacity-60" : ""}`}
        value={texto ?? mostrarPrecio(valor)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={terminar}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            cancelar.current = true;
            avisar(null);
            e.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
