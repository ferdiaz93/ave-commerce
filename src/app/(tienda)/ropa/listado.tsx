"use client";

import { useSearchParams } from "next/navigation";
import { precioPrincipal } from "@/lib/precios";
import { GRILLA, Tarjeta, type DatosTarjeta } from "../tarjeta";

export type Prenda = DatosTarjeta & { tallesQueHay: string[] };
type Props = { prendas: Prenda[]; talles: string[] };

/** Lee los filtros de la dirección, para que sirvan el botón "atrás" y los links compartidos. */
export function ListadoConFiltros(props: Props) {
  const q = useSearchParams();
  return <Listado {...props} talle={q.get("talle")} orden={q.get("orden")} />;
}

function cambiar(clave: string, valor: string | null) {
  const q = new URLSearchParams(window.location.search);
  if (valor) q.set(clave, valor);
  else q.delete(clave);
  window.history.replaceState(null, "", q.size ? `?${q}` : window.location.pathname);
}

export function Listado({ prendas, talles, talle, orden }: Props & { talle: string | null; orden: string | null }) {
  const elegido = talle && talles.includes(talle) ? talle : null;
  const lista = elegido ? prendas.filter((p) => p.tallesQueHay.includes(elegido)) : [...prendas];
  if (orden === "menor") lista.sort((a, b) => precioPrincipal(a) - precioPrincipal(b));
  if (orden === "mayor") lista.sort((a, b) => precioPrincipal(b) - precioPrincipal(a));

  return (
    <>
      {talles.length > 1 && (
        <fieldset>
          <legend className="mb-3 font-semibold">Mostrar solo mi talle</legend>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-3 md:flex md:flex-wrap">
            {talles.map((t) => (
              <button
                key={t} type="button" aria-pressed={t === elegido} onClick={() => cambiar("talle", t === elegido ? null : t)}
                className={`h-12 min-w-17 rounded-lg border-[1.5px] px-3 font-semibold ${t === elegido ? "border-tinta bg-tinta text-blanco" : "border-linea bg-blanco"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex items-center justify-between gap-4 text-sm">
        <p role="status">{lista.length} {lista.length === 1 ? "prenda" : "prendas"}{elegido && ` en talle ${elegido}`}</p>
        <select
          aria-label="Ordenar" value={orden === "menor" || orden === "mayor" ? orden : ""} onChange={(e) => cambiar("orden", e.target.value || null)}
          className="h-11 cursor-pointer bg-blanco text-right underline underline-offset-4"
        >
          <option value="">Lo más nuevo primero</option>
          <option value="menor">Menor precio primero</option>
          <option value="mayor">Mayor precio primero</option>
        </select>
      </div>
      {lista.length ? (
        <ul className={GRILLA}>{lista.map((p, i) => <li key={p.id}><Tarjeta p={p} prioridad={i < 2} /></li>)}</ul>
      ) : (
        <p>{prendas.length ? "No hay prendas en ese talle por ahora." : "Todavía no hay prendas para mostrar."}</p>
      )}
    </>
  );
}
