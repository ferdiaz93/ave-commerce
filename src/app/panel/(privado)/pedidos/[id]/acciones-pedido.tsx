"use client";

import { useState, useTransition } from "react";
import { estilos } from "@/app/estilos";
import { destino, NOMBRE_ESTADO, type EstadoPedido, type MedioPago, type Paso } from "@/lib/pedido";
import { mostrarPrecio } from "@/lib/precios";
import { cambiarEstado, consultarPago, guardarSeguimiento } from "../acciones";

type Datos = { id: string; estado: EstadoPedido; medio_pago: MedioPago; pagado_en: string | null; total: number; devuelto: number; seguimiento: string | null };

function explicar(p: Datos) {
  const mp = p.medio_pago === "mercado_pago";
  if (p.estado === "esperando_pago")
    return mp ? "El cliente todavía no terminó de pagar. Cuando pague, el pedido pasa solo a “Para entregar”."
      : `Fijate en tu cuenta que hayan llegado ${mostrarPrecio(p.total)}. Recién ahí marcalo como pagado.`;
  if (p.estado === "pagado") return "Ya está pagado. Prepará las prendas y coordiná la entrega.";
  if (p.estado === "enviado") return "Está en camino. Cuando el cliente lo reciba, marcalo como entregado.";
  if (p.estado === "entregado") return "Listo, no queda nada por hacer.";
  if (p.pagado_en && p.devuelto < p.total)
    return `El cliente ya había pagado. Si todavía no le devolviste la plata, hacelo ${mp ? "desde tu cuenta de Mercado Pago" : "por transferencia"}.`;
  return p.devuelto ? "Se le devolvió la plata al cliente." : "No hay nada que cobrar ni entregar.";
}

export function Acciones({ pedido: p }: { pedido: Datos }) {
  const [ocupado, empezar] = useTransition();
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [numero, setNumero] = useState(p.seguimiento ?? "");

  const hacer = (accion: () => Promise<{ error: string | null; aviso?: string }>) => {
    setMensaje(null);
    empezar(async () => {
      try {
        const r = await accion();
        setMensaje(r.error ? { texto: r.error, error: true } : r.aviso ? { texto: r.aviso, error: false } : null);
        setConfirmando(false);
      } catch {
        setMensaje({ texto: "No se pudo guardar. Revisá tu conexión y probá de nuevo.", error: true });
      }
    });
  };
  const boton = (paso: Paso, texto: string, estilo: string) =>
    destino(p, paso) && <button type="button" disabled={ocupado} className={estilo} onClick={() => hacer(() => cambiarEstado(p.id, p.estado, paso))}>{texto}</button>;
  const anterior = destino(p, "volver");

  return (
    <section className="flex flex-col gap-4">
      <p className="text-lg">{explicar(p)}</p>
      {mensaje && <p role={mensaje.error ? "alert" : "status"} className={mensaje.error ? estilos.error : estilos.aviso}>{mensaje.texto}</p>}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {boton("pagado", "Marcar como pagado", estilos.principal)}
        {boton("enviado", "Marcar como enviado", estilos.principal)}
        {boton("entregado", "Marcar como entregado", p.estado === "enviado" ? estilos.principal : estilos.secundario)}
      </div>

      {p.estado === "enviado" && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); hacer(() => guardarSeguimiento(p.id, numero)); }}>
          <label className={`${estilos.etiqueta} min-w-0 flex-1`}>
            Número de seguimiento, si tiene
            <input className={estilos.campo} value={numero} maxLength={100} autoComplete="off" onChange={(e) => setNumero(e.target.value)} />
          </label>
          <button className={estilos.secundario} disabled={ocupado || numero.trim() === (p.seguimiento ?? "")}>Guardar</button>
        </form>
      )}

      {confirmando ? (
        <div className="flex flex-col gap-3 rounded-lg border-2 border-tinta p-4">
          <p className="font-semibold">¿Cancelar este pedido?</p>
          <p>{p.pagado_en ? "Ya está pagado y cancelarlo no devuelve la plata: eso lo tenés que hacer aparte." : "El cliente ya no va a poder pagarlo."}</p>
          <div className="flex flex-wrap gap-3">
            {boton("cancelado", "Sí, cancelar el pedido", estilos.principal)}
            <button type="button" className={estilos.secundario} disabled={ocupado} onClick={() => setConfirmando(false)}>No, dejarlo como está</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {anterior && boton("volver", `Volver a “${NOMBRE_ESTADO[anterior]}”`, "py-2 underline disabled:opacity-60")}
          {p.medio_pago === "mercado_pago" && <button type="button" disabled={ocupado} className="py-2 underline disabled:opacity-60" onClick={() => hacer(() => consultarPago(p.id))}>Consultar el pago en Mercado Pago</button>}
          {destino(p, "cancelado") && <button type="button" disabled={ocupado} className="py-2 underline disabled:opacity-60" onClick={() => setConfirmando(true)}>Cancelar el pedido</button>}
        </div>
      )}
    </section>
  );
}
