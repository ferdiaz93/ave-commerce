"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mostrarPrecio } from "@/lib/precios";
import type { Categoria } from "@/lib/producto";
import { estilos } from "@/app/estilos";
import { Fichas } from "../../../fichas";
import { ajustarPrecios, type Ajuste, type FilaAjuste } from "../acciones";

type Resultado = { clave: string; error: string | null; filas: FilaAjuste[] };

function leerPorcentaje(texto: string) {
  const limpio = texto.replace(/[%\s]/g, "").replace(",", ".");
  const n = /^\d{1,3}(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : NaN;
  return n > 0 ? n : null;
}

export function FormularioPrecios({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [accion, setAccion] = useState("subir");
  const [categoria, setCategoria] = useState("todas");
  const [precio, setPrecio] = useState("los-dos");
  const [texto, setTexto] = useState("10");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [aplicando, setAplicando] = useState(false);

  const porcentaje = leerPorcentaje(texto);
  const maximo = accion === "subir" ? 500 : 90;
  const problema =
    porcentaje === null ? "Escribí un porcentaje, por ejemplo 10."
    : porcentaje > maximo ? `El máximo para ${accion} es ${maximo} %.` : null;
  // La clave identifica las opciones elegidas: solo se puede aplicar lo que se está viendo.
  const clave = problema || porcentaje === null ? "" : JSON.stringify({
    porcentaje: accion === "subir" ? porcentaje : -porcentaje,
    categoriaId: categoria === "todas" ? null : categoria,
    minorista: precio !== "por-mayor", mayorista: precio !== "por-menor",
  } satisfies Ajuste);

  useEffect(() => {
    if (!clave) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      let r: Awaited<ReturnType<typeof ajustarPrecios>>;
      try {
        r = await ajustarPrecios(JSON.parse(clave), false);
      } catch {
        r = { error: "No se pudo calcular. Revisá tu conexión y probá de nuevo." };
      }
      if (vigente) setResultado({ clave, error: r.error, filas: r.error === null ? r.filas : [] });
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [clave]);

  const vista = resultado?.clave === clave ? resultado : null;
  const filas = vista?.filas ?? [];
  const mal = filas.filter((f) => !f.valido);
  const listo = filas.length > 0 && mal.length === 0 && !vista?.error;
  const cantidad = filas.length === 1 ? "1 producto" : `${filas.length} productos`;

  async function aplicar() {
    setAplicando(true);
    let error = "No se pudo confirmar el cambio. Mirá la lista de productos antes de volver a intentarlo.";
    try {
      const r = await ajustarPrecios(JSON.parse(clave), true);
      if (r.error === null) return router.push(`/panel/productos?ajustados=${r.filas.length}`);
      error = r.error;
    } catch {}
    setResultado({ clave, error, filas: [] });
    setAplicando(false);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_480px] lg:gap-16">
      <fieldset disabled={aplicando} className="flex min-w-0 flex-col gap-7">
        <Pregunta texto="¿Qué querés hacer?">
          <Fichas nombre="accion" valor={accion} alCambiar={setAccion} opciones={[{ valor: "subir", texto: "Subir" }, { valor: "bajar", texto: "Bajar" }]} />
        </Pregunta>
        <Pregunta texto="¿A qué productos?">
          <Fichas nombre="categoria" valor={categoria} alCambiar={setCategoria} opciones={[{ valor: "todas", texto: "Toda la tienda" }, ...categorias.map((c) => ({ valor: c.id, texto: c.nombre }))]} />
        </Pregunta>
        <Pregunta texto="¿Qué precio?">
          <Fichas nombre="precio" valor={precio} alCambiar={setPrecio} opciones={[{ valor: "los-dos", texto: "Los dos" }, { valor: "por-menor", texto: "Por menor" }, { valor: "por-mayor", texto: "Por mayor" }]} />
        </Pregunta>
        <label className="flex flex-col gap-3 text-xl font-semibold">
          ¿Cuánto por ciento?
          <span className="flex items-center gap-3">
            <input inputMode="decimal" autoComplete="off" className={`${estilos.campo} max-w-32 text-base`} value={texto} onChange={(e) => setTexto(e.target.value)} />
            %
          </span>
        </label>
      </fieldset>

      <section aria-live="polite" className="flex min-w-0 flex-col gap-4 rounded-lg bg-niebla p-5 md:p-7">
        <h2 className={estilos.subtitulo}>Así van a quedar</h2>
        {problema ? <p>{problema}</p>
          : !vista ? <p>Calculando…</p>
          : vista.error ? <p role="alert" className="font-semibold">{vista.error}</p>
          : filas.length === 0 ? <p>No hay productos con ese precio para cambiar.</p>
          : (
            <>
              {mal.length > 0 && (
                <p role="alert" className="rounded-lg border-2 border-tinta bg-blanco px-4 py-3 font-semibold">
                  No se puede aplicar: el precio por mayor o la oferta quedarían más altos que el precio por menor en {mal.map((f) => f.nombre).join(", ")}.
                </p>
              )}
              <div className="max-h-96 overflow-y-auto" tabIndex={0} role="group" aria-label="Precios de antes y después">
                <ul className="flex flex-col gap-4">
                  {filas.map((f) => (
                    <li key={f.id} className="border-b border-linea pb-3">
                      <p className="font-semibold break-words">{f.nombre}</p>
                      <dl>
                        {precio !== "por-mayor" && <Cambio etiqueta="Por menor" antes={f.minorista_antes} despues={f.minorista_despues} />}
                        {precio !== "por-mayor" && <Cambio etiqueta="Oferta" antes={f.oferta_antes} despues={f.oferta_despues} />}
                        {precio !== "por-menor" && <Cambio etiqueta="Por mayor" antes={f.mayorista_antes} despues={f.mayorista_despues} />}
                      </dl>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-sm text-tinta-suave">Redondeamos a la centena más cercana.</p>
            </>
          )}
        <button type="button" className={estilos.principal} disabled={!listo || aplicando} onClick={aplicar}>
          {aplicando ? "Cambiando precios…" : listo ? `${accion === "subir" ? "Subir" : "Bajar"} ${String(porcentaje).replace(".", ",")} % a ${cantidad}` : "Cambiar precios"}
        </button>
        <Link href="/panel/productos" className={estilos.secundario}>Volver sin cambiar nada</Link>
      </section>
    </div>
  );
}

function Pregunta({ texto, children }: { texto: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-xl font-semibold">{texto}</legend>
      {children}
    </fieldset>
  );
}

function Cambio({ etiqueta, antes, despues }: { etiqueta: string; antes: number | null; despues: number | null }) {
  if (antes === null || despues === null) return null;
  return (
    <div className="grid grid-cols-[1fr_auto] gap-3">
      <dt className="text-tinta-suave">{etiqueta}</dt>
      <dd><span className="text-tinta-suave">{mostrarPrecio(antes)} a </span><strong>{mostrarPrecio(despues)}</strong></dd>
    </div>
  );
}
