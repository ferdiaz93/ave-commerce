"use client";

import { useRef, useState } from "react";
import { estilos } from "@/app/estilos";
import { leerEntero, PAQUETES_MAXIMOS, revisarEnvios, type Paquete } from "@/lib/envio";
import { guardarEnvios } from "./acciones";

type Fila = { clave: number; nombre: string; largo: string; ancho: string; alto: string; hasta: string };
const MEDIDAS = [["largo", "Largo (cm)"], ["ancho", "Ancho (cm)"], ["alto", "Alto (cm)"], ["hasta", "Hasta (gramos)"]] as const;

export function FormularioEnvios({ inicial, categorias }: {
  inicial: { origen: string; paquetes: Paquete[] }; categorias: { id: string; nombre: string; peso: number | null }[];
}) {
  const [origen, setOrigen] = useState(inicial.origen);
  const [pesos, setPesos] = useState(() => Object.fromEntries(categorias.map((c) => [c.id, c.peso === null ? "" : String(c.peso)])));
  const [paquetes, setPaquetes] = useState<Fila[]>(() => inicial.paquetes.map((p, clave) => ({
    clave, nombre: p.nombre, largo: String(p.largo), ancho: String(p.ancho), alto: String(p.alto), hasta: String(p.hasta),
  })));
  const proxima = useRef(inicial.paquetes.length);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const cambiar = (clave: number, parte: Partial<Fila>) => setPaquetes((l) => l.map((p) => (p.clave === clave ? { ...p, ...parte } : p)));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const r = revisarEnvios({
      origen,
      // Un 0 no pasa la revisión: así se avisa si escribió algo que no es un número.
      pesos: categorias.map((c) => ({ id: c.id, peso: pesos[c.id].trim() ? leerEntero(pesos[c.id]) ?? 0 : null })),
      paquetes: paquetes.map((p) => ({
        nombre: p.nombre, largo: leerEntero(p.largo) ?? 0, ancho: leerEntero(p.ancho) ?? 0, alto: leerEntero(p.alto) ?? 0, hasta: leerEntero(p.hasta) ?? 0,
      })),
    });
    if ("error" in r) return setMensaje({ texto: r.error, error: true });
    setGuardando(true);
    setMensaje(null);
    let error: string | null = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";
    try {
      error = (await guardarEnvios(r.ajustes)).error;
    } catch {}
    setMensaje(error ? { texto: error, error: true } : { texto: "Guardaste los datos de envío.", error: false });
    setGuardando(false);
  }

  return (
    <form onSubmit={guardar} noValidate className="flex max-w-xl flex-col gap-8 border-t border-linea pt-10">
      <div className="flex flex-col gap-2">
        <h2 className={estilos.subtitulo}>Envíos</h2>
        <p className="text-tinta-suave">Con estos datos vamos a calcular el costo del envío. Por ahora la tienda no lo cobra: se coordina por WhatsApp.</p>
      </div>

      <fieldset disabled={guardando} className="flex min-w-0 flex-col gap-8">
        <label className={estilos.etiqueta}>
          Código postal desde donde despachás
          <input className={`${estilos.campo} max-w-40`} value={origen} inputMode="numeric" autoComplete="off" maxLength={4} onChange={(e) => setOrigen(e.target.value)} />
        </label>

        {categorias.length > 0 && (
          <fieldset className="flex min-w-0 flex-col gap-3">
            <legend className="mb-1 font-semibold">Cuánto pesa una prenda, en gramos</legend>
            <p className="text-sm text-tinta-suave">Un peso aproximado por categoría. Si una prenda pesa distinto, lo cambiás en ese producto.</p>
            {categorias.map((c) => (
              <label key={c.id} className="flex items-center justify-between gap-4">
                <span className="min-w-0 break-words">{c.nombre}</span>
                <input className={`${estilos.campo} w-32! shrink-0`} value={pesos[c.id]} inputMode="numeric" autoComplete="off" maxLength={6} placeholder="Falta" onChange={(e) => setPesos((x) => ({ ...x, [c.id]: e.target.value }))} />
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-1 font-semibold">Paquetes que usás</legend>
          <p className="text-sm text-tinta-suave">Medidas del paquete ya armado, y hasta cuántos gramos de ropa entran. Para cada pedido se elige el más chico donde entre todo.</p>
          {paquetes.map((p, i) => (
            <fieldset key={p.clave} className="flex min-w-0 flex-col gap-3 rounded-lg bg-niebla p-4">
              <legend className="sr-only">Paquete {i + 1}</legend>
              <label className={estilos.etiqueta}>
                Nombre
                <input className={estilos.campo} value={p.nombre} maxLength={40} autoComplete="off" placeholder="Por ejemplo, Bolsa chica" onChange={(e) => cambiar(p.clave, { nombre: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {MEDIDAS.map(([k, texto]) => (
                  <label key={k} className={`${estilos.etiqueta} text-sm`}>
                    {texto}
                    <input className={`${estilos.campo} text-base`} value={p[k]} inputMode="numeric" autoComplete="off" maxLength={6} onChange={(e) => cambiar(p.clave, { [k]: e.target.value })} />
                  </label>
                ))}
              </div>
              <button type="button" className="self-start py-1 underline" onClick={() => setPaquetes((l) => l.filter((x) => x.clave !== p.clave))}>Quitar {p.nombre.trim() || "este paquete"}</button>
            </fieldset>
          ))}
          {paquetes.length < PAQUETES_MAXIMOS && (
            <button
              type="button" className={`${estilos.secundario} self-start`}
              onClick={() => { const clave = proxima.current++; setPaquetes((l) => [...l, { clave, nombre: "", largo: "", ancho: "", alto: "", hasta: "" }]); }}
            >
              Agregar un paquete
            </button>
          )}
        </fieldset>
      </fieldset>

      <div className="flex flex-col gap-4">
        {mensaje && <p role={mensaje.error ? "alert" : "status"} className={mensaje.error ? estilos.error : estilos.aviso}>{mensaje.texto}</p>}
        <button className={estilos.principal} disabled={guardando}>{guardando ? "Guardando…" : "Guardar datos de envío"}</button>
      </div>
    </form>
  );
}
