"use client";

import { useEffect, useState } from "react";
import { estilos } from "@/app/estilos";
import type { Renglon } from "@/lib/carrito";
import { esCodigoPostal, masCercanas, PROVINCIAS, type Cotizacion, type Sucursal } from "@/lib/envio";
import { mostrarPrecio } from "@/lib/precios";

type Eleccion = "domicilio" | "sucursal" | "coordinar";
const DIRECCION = { calle: "", numero: "", piso: "", ciudad: "", provincia: "", sucursal: "" };
const PROVINCIAS_ORDENADAS = Object.entries(PROVINCIAS).sort((a, b) => a[1].localeCompare(b[1], "es"));

/** Lo que eligió el cliente para recibir el pedido, y cuánto sale. */
export function useEntrega(renglones: Renglon[], ofreceEnvios: boolean) {
  const [codigoPostal, setCodigoPostal] = useState("");
  const [elegida, setElegida] = useState<Eleccion | null>(ofreceEnvios ? null : "coordinar");
  const [direccion, setDireccion] = useState(DIRECCION);
  const [respuesta, setRespuesta] = useState<{ clave: string; opciones: Cotizacion[]; fallo: string } | null>(null);
  const [vuelta, setVuelta] = useState(0);

  // Si cambia el código postal o el carrito, lo cotizado antes deja de valer.
  const clave = ofreceEnvios && renglones.length && esCodigoPostal(codigoPostal) ? JSON.stringify({ codigoPostal, renglones }) : null;
  useEffect(() => {
    if (!clave) return;
    const corte = new AbortController();
    fetch("/api/envio", { method: "POST", headers: { "content-type": "application/json" }, body: clave, signal: corte.signal })
      .then(async (r) => {
        const x = (await r.json()) as { opciones?: Cotizacion[]; error?: string };
        setRespuesta({ clave, opciones: x.opciones ?? [], fallo: x.opciones ? "" : (x.error ?? "No pudimos calcular el envío.") });
      })
      .catch(() => {
        if (!corte.signal.aborted) setRespuesta({ clave, opciones: [], fallo: "No pudimos calcular el envío. Revisá tu conexión." });
      });
    return () => corte.abort();
  }, [clave, vuelta]);

  const actual = clave && respuesta?.clave === clave ? respuesta : null;
  const cotizacion = actual?.opciones.find((o) => o.entrega === elegida);
  return {
    codigoPostal, setCodigoPostal, direccion, setDireccion, setElegida, actual,
    calculando: clave !== null && !actual,
    elegida: elegida === "coordinar" || cotizacion ? elegida : null,
    precio: cotizacion?.precio ?? 0,
    /** El servidor cotizó de nuevo al confirmar y manda lo que vale ahora. */
    actualizar: (opciones: Cotizacion[]) => clave && setRespuesta({ clave, opciones, fallo: "" }),
    reintentar: () => { setRespuesta(null); setVuelta((v) => v + 1); },
  };
}

export function Opcion({ nombre, valor, elegida, elegir, titulo, detalle, precio }: {
  nombre: string; valor: string; elegida: boolean; elegir: () => void; titulo: string; detalle: string; precio?: number;
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border-[1.5px] p-4 ${elegida ? "border-tinta" : "border-linea"}`}>
      <input type="radio" name={nombre} value={valor} checked={elegida} onChange={elegir} required className="mt-1 size-5 shrink-0 accent-tinta" />
      <span className="min-w-0 flex-1"><span className="block font-semibold">{titulo}</span><span className="text-sm text-tinta-suave">{detalle}</span></span>
      {precio !== undefined && <span className="font-semibold">{mostrarPrecio(precio)}</span>}
    </label>
  );
}

const plazo = (d: Cotizacion["dias"]) => (d ? `${d.desde === d.hasta ? d.desde : `${d.desde} a ${d.hasta}`} días hábiles desde que lo despachamos.` : "");

export function Entrega({ e }: { e: ReturnType<typeof useEntrega> }) {
  const { actual, elegida, direccion } = e;
  const cambiar = (campo: keyof typeof DIRECCION) => (x: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    // Al cambiar de provincia, la sucursal elegida ya no está en la lista.
    e.setDireccion({ ...direccion, ...(campo === "provincia" && { sucursal: "" }), [campo]: x.target.value });
  const campo = (c: keyof typeof DIRECCION) => ({ value: direccion[c], onChange: cambiar(c), className: estilos.campo });
  const precio = (tipo: Eleccion) => actual?.opciones.find((o) => o.entrega === tipo);
  const domicilio = precio("domicilio"), sucursal = precio("sucursal");

  const provincia = (
    <label className={estilos.etiqueta}>
      Provincia
      <select required autoComplete="address-level1" {...campo("provincia")}>
        <option value="">Elegí una provincia</option>
        {PROVINCIAS_ORDENADAS.map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
      </select>
    </label>
  );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-[19px] leading-6 font-semibold">Cómo querés recibirlo</legend>
      <label className={`${estilos.etiqueta} mb-2`}>
        Tu código postal
        <input
          inputMode="numeric" autoComplete="postal-code" aria-describedby="ayuda-cp" className={`${estilos.campo} max-w-40`} value={e.codigoPostal}
          // También entiende "C1425ABC".
          onChange={(x) => e.setCodigoPostal(x.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <span id="ayuda-cp" className="text-sm font-normal text-tinta-suave">Son 4 números. Con eso calculamos el envío.</span>
      </label>

      <div role="status" className="empty:hidden">
        {e.calculando && <p>Calculando el envío…</p>}
        {actual && !actual.opciones.length && !actual.fallo && <p className={estilos.aviso}>No pudimos calcular el envío de este pedido. Podés comprar igual y lo coordinamos por WhatsApp.</p>}
        {actual?.fallo && (
          <p className={`${estilos.error} flex flex-wrap items-center justify-between gap-x-4`}>
            {actual.fallo}<button type="button" onClick={e.reintentar} className="py-2 underline">Probar de nuevo</button>
          </p>
        )}
      </div>

      {domicilio && <Opcion nombre="entrega" valor="domicilio" elegida={elegida === "domicilio"} elegir={() => e.setElegida("domicilio")} titulo="Envío a domicilio" detalle={`Por Correo Argentino. ${plazo(domicilio.dias)}`} precio={domicilio.precio} />}
      {elegida === "domicilio" && (
        <div className="flex flex-col gap-5 py-3">
          <label className={estilos.etiqueta}>Calle<input required maxLength={100} {...campo("calle")} /></label>
          <div className="grid grid-cols-2 gap-4">
            <label className={estilos.etiqueta}>Número<input required maxLength={10} {...campo("numero")} /></label>
            <label className={estilos.etiqueta}><span>Piso o depto. <span className="font-normal text-tinta-suave">Opcional</span></span><input maxLength={40} {...campo("piso")} /></label>
          </div>
          <label className={estilos.etiqueta}>Ciudad o localidad<input required maxLength={80} autoComplete="address-level2" {...campo("ciudad")} /></label>
          {provincia}
        </div>
      )}

      {sucursal && <Opcion nombre="entrega" valor="sucursal" elegida={elegida === "sucursal"} elegir={() => e.setElegida("sucursal")} titulo="Retiro en una sucursal del correo" detalle={`Elegís una de Correo Argentino. ${plazo(sucursal.dias)}`} precio={sucursal.precio} />}
      {elegida === "sucursal" && (
        <div className="flex flex-col gap-5 py-3">
          {provincia}
          {direccion.provincia && <ElegirSucursal key={direccion.provincia} provincia={direccion.provincia} codigoPostal={e.codigoPostal} {...campo("sucursal")} />}
        </div>
      )}

      <Opcion nombre="entrega" valor="coordinar" elegida={elegida === "coordinar"} elegir={() => e.setElegida("coordinar")} titulo="Coordinar por WhatsApp" detalle="Te escribimos después de la compra. El envío no está incluido en el total." />
    </fieldset>
  );
}

function ElegirSucursal({ provincia, codigoPostal, ...campo }: {
  provincia: string; codigoPostal: string; value: string; className: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  const [lista, setLista] = useState<Sucursal[] | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let sigue = true;
    fetch(`/api/envio/sucursales?provincia=${provincia}`)
      .then((r) => r.json() as Promise<{ sucursales?: Sucursal[] }>)
      .then((x) => x.sucursales ?? [], () => [])
      .then((s) => sigue && setLista(s));
    return () => { sigue = false; };
  }, [provincia, vuelta]);

  if (!lista) return <p role="status">Buscando sucursales…</p>;
  if (!lista.length)
    return (
      <p role="alert" className={`${estilos.error} flex flex-wrap items-center justify-between gap-x-4`}>
        No pudimos traer las sucursales. <button type="button" onClick={() => { setLista(null); setVuelta((v) => v + 1); }} className="py-2 underline">Probar de nuevo</button>
      </p>
    );
  const opcion = (s: Sucursal) => <option key={s.codigo} value={s.codigo}>{s.ciudad}: {s.nombre}, {s.calle} {s.numero}</option>;
  return (
    <label className={estilos.etiqueta}>
      Sucursal
      <select required {...campo}>
        <option value="">Elegí una sucursal</option>
        <optgroup label={`Código postal más parecido a ${codigoPostal}`}>{masCercanas(lista, codigoPostal).map(opcion)}</optgroup>
        <optgroup label={`Todas, en ${PROVINCIAS[provincia]}`}>{lista.map(opcion)}</optgroup>
      </select>
    </label>
  );
}
