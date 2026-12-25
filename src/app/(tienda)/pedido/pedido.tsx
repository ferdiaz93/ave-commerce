"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { estilos } from "@/app/estilos";
import { NOMBRE_ENTREGA } from "@/lib/envio";
import { esId, type VistaPedido } from "@/lib/pedido";
import { mostrarPrecio } from "@/lib/precios";
import { linkWhatsapp } from "@/lib/sitio";

const CADA_MS = 4000;
const CONSULTAS = 8;

function mensaje(p: VistaPedido, confirmando: boolean, volvioDePagar: boolean): [titulo: string, detalle: string] {
  if (p.estado === "pagado")
    return ["¡Gracias por tu compra!", `Recibimos tu pago. ${p.entrega === "coordinar" ? "Te escribimos por WhatsApp para coordinar la entrega." : "Te escribimos por WhatsApp cuando lo despachemos."}`];
  if (p.estado === "enviado") return ["Tu pedido está en camino", `${p.seguimiento ? `Número de seguimiento: ${p.seguimiento}. ` : ""}Si tenés alguna duda con la entrega, escribinos.`];
  if (p.estado === "entregado") return ["Tu pedido ya fue entregado", "Si algo no quedó bien, escribinos."];
  if (p.estado === "cancelado") return ["Este pedido está cancelado", "Si no lo esperabas, escribinos."];
  if (p.medio === "transferencia") return ["Falta la transferencia", "Tu pedido ya está guardado. Transferí el total y mandanos el comprobante."];
  if (confirmando) return ["Estamos confirmando tu pago", "Puede tardar unos minutos. Guardá esta página para ver cómo sigue."];
  if (p.pago === "rechazado") return ["El pago no se completó", "Tu pedido sigue guardado. Podés probar de nuevo con otro medio de pago."];
  if (volvioDePagar) return ["Todavía no nos figura el pago", "Si elegiste pagar en efectivo, se confirma cuando pagues el cupón. Si no llegaste a pagar, podés hacerlo ahora."];
  return ["Falta el pago", "Tu pedido ya está guardado. Podés pagarlo ahora."];
}

export function Pedido() {
  const q = useSearchParams();
  // Mercado Pago agrega sus datos al volver; external_reference es el mismo id.
  const pedidoId = q.get("id") ?? q.get("external_reference");
  const id = esId(pedidoId) ? pedidoId : null;
  const resultado = q.get("status") ?? q.get("collection_status");
  const volvioDePagar = resultado !== null;
  // Mercado Pago ya lo aprobó y falta que se acredite: no hay que ofrecer pagar otra vez.
  const aprobado = resultado === "approved" || resultado === "in_process";
  const [pedido, setPedido] = useState<VistaPedido | null>();
  const [fallo, setFallo] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [pagando, setPagando] = useState(false);
  const [error, setError] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!id) return;
    let sigue = true, n = 0, espera: ReturnType<typeof setTimeout>;
    async function consultar() {
      try {
        const r = await fetch(`/api/pedidos/${id}`);
        if (!sigue) return;
        if (!r.ok && r.status !== 404) throw new Error();
        const p = (await r.json()) as VistaPedido | null;
        if (!sigue) return;
        setPedido(p);
        setFallo(false);
        // La acreditación puede llegar unos segundos después de volver.
        const falta = p?.estado === "esperando_pago" && (p.pago === "en_proceso" || (p.pago === "pendiente" && volvioDePagar));
        if (falta && ++n < CONSULTAS) espera = setTimeout(consultar, CADA_MS);
      } catch {
        if (sigue) setFallo(true);
      }
    }
    consultar();
    // Al volver "atrás" desde Mercado Pago la página puede estar congelada.
    const volver = (e: PageTransitionEvent) => { if (e.persisted) { setPagando(false); setVuelta((v) => v + 1); } };
    window.addEventListener("pageshow", volver);
    return () => { sigue = false; clearTimeout(espera); window.removeEventListener("pageshow", volver); };
  }, [id, volvioDePagar, vuelta]);

  async function pagar() {
    setPagando(true);
    setError("");
    try {
      const r = await fetch(`/api/pedidos/${id}/pagar`, { method: "POST" });
      if (r.status === 429) throw new Error("Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo.");
      if (!r.ok) throw new Error();
      const { url } = (await r.json()) as { url: string | null };
      if (url) { window.location.assign(url); return; }
      // Sin link: el pago ya entró o se está procesando.
      setVuelta((v) => v + 1);
    } catch (e) {
      setError((e instanceof Error && !(e instanceof TypeError) && e.message) || "No pudimos abrir Mercado Pago. Probá de nuevo en un minuto.");
    }
    setPagando(false);
  }

  if (!id || pedido === null)
    return (
      <>
        <h1 className="text-[28px] leading-8 font-bold tracking-tight">No encontramos ese pedido</h1>
        <p>Fijate que el link esté completo, o escribinos y lo buscamos.</p>
        <Link href="/contacto" className={`${estilos.principal} self-start`}>Ir a contacto</Link>
      </>
    );
  if (!pedido)
    return fallo ? (
      <>
        <p role="alert" className={estilos.error}>No pudimos mostrar tu pedido. Revisá tu conexión y probá de nuevo.</p>
        <button type="button" className={`${estilos.principal} self-start`} onClick={() => setVuelta((v) => v + 1)}>Probar de nuevo</button>
      </>
    ) : <p role="status">Buscando tu pedido…</p>;

  const confirmando = pedido.pago === "en_proceso" || (pedido.pago === "pendiente" && aprobado);
  const [titulo, detalle] = mensaje(pedido, confirmando, volvioDePagar);
  const t = pedido.transferencia;
  const whatsapp = linkWhatsapp(t
    ? `Hola, te mando el comprobante del pedido ${pedido.numero}, por ${mostrarPrecio(pedido.total)}.`
    : `Hola, te escribo por el pedido ${pedido.numero}.`);
  const puedePagar = pedido.estado === "esperando_pago" && pedido.medio === "mercado_pago" && !confirmando;

  return (
    <>
      <div role="status" className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-8 font-bold tracking-tight">{titulo}</h1>
        <p>{detalle}</p>
      </div>

      {t && (
        <div className="flex flex-col gap-3 rounded-lg bg-benteveo p-4">
          <dl className="flex flex-col gap-3">
            <div><dt>Alias</dt><dd className="text-[22px] leading-7 font-bold break-all">{t.alias}</dd></div>
            {t.titular && <div><dt>A nombre de</dt><dd className="font-semibold">{t.titular}</dd></div>}
            <div><dt>Total a transferir</dt><dd className="text-[22px] leading-7 font-bold">{mostrarPrecio(pedido.total)}</dd></div>
          </dl>
          <button
            type="button" className={estilos.secundario}
            onClick={() => navigator.clipboard?.writeText(t.alias).then(() => setCopiado(true), () => {})}
          >
            <span aria-live="polite">{copiado ? "Alias copiado" : "Copiar el alias"}</span>
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {error && <p role="alert" className={estilos.error}>{error}</p>}
        {puedePagar && <button type="button" disabled={pagando} onClick={pagar} className={estilos.principal}>{pagando ? "Un momento…" : `Pagar ${mostrarPrecio(pedido.total)} con Mercado Pago`}</button>}
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener" className={t ? estilos.principal : estilos.secundario}>{t ? "Mandar el comprobante por WhatsApp" : "Escribir por WhatsApp"}</a>}
      </div>

      <section className="flex flex-col gap-3 rounded-lg bg-niebla p-4">
        <h2 className="text-[19px] leading-6 font-semibold">Pedido {pedido.numero}</h2>
        <ul className="flex flex-col gap-2">
          {pedido.items.map((i) => (
            <li key={`${i.producto_nombre}${i.color}${i.talle}`} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">
                {i.cantidad} x {i.producto_nombre}
                <span className="block text-sm text-tinta-suave">{i.color}, talle {i.talle}{i.lista_precios === "mayorista" && ", precio por mayor"}</span>
              </span>
              <span>{mostrarPrecio(i.precio_unitario * i.cantidad)}</span>
            </li>
          ))}
        </ul>
        {pedido.envio > 0 && <p className="flex justify-between gap-4"><span>{NOMBRE_ENTREGA[pedido.entrega]}</span><span>{mostrarPrecio(pedido.envio)}</span></p>}
        <p className="flex justify-between gap-4 border-t border-linea pt-3 text-[19px] leading-6 font-semibold"><span>Total</span><span>{mostrarPrecio(pedido.total)}</span></p>
      </section>
    </>
  );
}
