"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { leerEntero } from "@/lib/envio";
import { leerPrecio, leerPrecios, mostrarPrecio } from "@/lib/precios";
import { claveVariante, revisarProducto, type Categoria, type DatosProducto } from "@/lib/producto";
import { estilos } from "@/app/estilos";
import { Fichas } from "../../fichas";
import { Interruptor } from "../../interruptor";
import { crearCategoria, guardarProducto } from "./acciones";
import { Descripcion } from "./descripcion";
import { Eliminar } from "./eliminar";
import { Fotos } from "./fotos";
import { TallesYColores } from "./talles-y-colores";
import { AYUDA_PRECIOS, VACIO } from "./textos-precios";

const texto = (n: number | null) => (n === null ? "" : mostrarPrecio(n));

export function Editor({ id, titulo, inicial, categorias: iniciales, fotosActivas, iaActiva }: {
  id: string | null; titulo: string; inicial: DatosProducto; categorias: Categoria[]; fotosActivas: boolean; iaActiva: boolean;
}) {
  const router = useRouter();
  // Con los envíos apagados el peso no se pide ni se toca.
  const conPeso = inicial.peso !== undefined;
  const [d, setD] = useState(() => ({
    ...inicial, minorista: texto(inicial.minorista), mayorista: texto(inicial.mayorista), oferta: texto(inicial.oferta),
    minimoMayorista: String(inicial.minimoMayorista), peso: String(inicial.peso ?? ""),
  }));
  const conMayor = d.mayorista.trim() !== "";
  const [categorias, setCategorias] = useState(iniciales);
  // Un objeto nuevo por intento, para volver a mostrar el aviso aunque el error sea el mismo.
  const [error, setError] = useState<{ texto: string } | null>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [tocado, setTocado] = useState(false);

  function cambiar(parte: Partial<typeof d>) {
    setD((x) => ({ ...x, ...parte }));
    setTocado(true);
  }

  useEffect(() => {
    if (!tocado || guardando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [tocado, guardando]);

  // El botón de arriba queda lejos del aviso: hay que llevar la vista hasta ahí.
  useEffect(() => {
    if (error) aviso.current?.scrollIntoView({ block: "center" });
  }, [error]);

  async function guardar() {
    const precios = leerPrecios(d);
    if ("error" in precios) return setError({ texto: precios.error });
    const combinaciones = new Set(d.colores.flatMap((c) => d.talles.map((t) => claveVariante(c.nombre, t))));
    const datos: DatosProducto = {
      ...d, ...precios,
      // Si no se vende por mayor no se pide: se conserva el que tenía.
      minimoMayorista: !conMayor ? inicial.minimoMayorista : /^\d{1,4}$/.test(d.minimoMayorista.trim()) ? Number(d.minimoMayorista) : 0,
      peso: conPeso ? (d.peso.trim() ? leerEntero(d.peso) ?? 0 : null) : undefined,
      noHay: d.noHay.filter((k) => combinaciones.has(k)),
    };
    const problema = revisarProducto(datos);
    if (problema) return setError({ texto: problema });
    setError(null);
    setGuardando(true);
    try {
      const r = await guardarProducto(id, datos);
      if (r.error === null) return router.push(`/panel/productos?guardado=${r.id}`);
      setError({ texto: r.error });
    } catch {
      setError({ texto: "No se pudo guardar. Revisá tu conexión y probá de nuevo. Tus cambios siguen acá." });
    }
    setGuardando(false);
  }

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={`${estilos.titulo} w-full break-words lg:w-auto lg:flex-1`}>{titulo}</h1>
        <Link
          href="/panel/productos" className={`${estilos.secundario} grow md:grow-0`}
          onClick={(e) => { if (tocado && !window.confirm("Hay cambios sin guardar. ¿Querés salir igual?")) e.preventDefault(); }}
        >
          Volver sin guardar
        </Link>
        <BotonGuardar guardando={guardando} subiendo={subiendo} generando={generando} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-6">
          <label className={estilos.etiqueta}>
            Nombre
            <input className={estilos.campo} value={d.nombre} maxLength={120} onChange={(e) => cambiar({ nombre: e.target.value })} />
          </label>
          <Descripcion
            valor={d.descripcion} alCambiar={(descripcion) => cambiar({ descripcion })} iaActiva={iaActiva}
            nombre={d.nombre} categoria={categorias.find((c) => c.id === d.categoriaId)?.nombre ?? ""}
            generando={generando} alGenerar={setGenerando}
          />
          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2.5 font-semibold">Categoría</legend>
            {categorias.length > 0 && (
              <Fichas nombre="categoria" valor={d.categoriaId} alCambiar={(v) => cambiar({ categoriaId: v })} opciones={categorias.map((c) => ({ valor: c.id, texto: c.nombre }))} />
            )}
            <NuevaCategoria alCrear={(c) => { setCategorias((l) => [...l, c]); cambiar({ categoriaId: c.id }); }} />
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-3">
            {([["minorista", "Precio por menor"], ["mayorista", "Precio por mayor"], ["oferta", "Oferta por menor"]] as const).map(([k, etiqueta]) => (
              <label key={k} className={estilos.etiqueta}>
                {etiqueta}
                <input
                  className={estilos.campo} inputMode="numeric" autoComplete="off" placeholder={VACIO[k]} value={d[k]}
                  onChange={(e) => cambiar({ [k]: e.target.value })}
                  onBlur={() => { const n = leerPrecio(d[k]); if (n !== null) setD((x) => ({ ...x, [k]: mostrarPrecio(n) })); }}
                />
              </label>
            ))}
            <p className="text-sm text-tinta-suave sm:col-span-3">{AYUDA_PRECIOS}</p>
          </div>
          {conMayor && <label className="flex flex-wrap items-center gap-x-3 gap-y-2 font-semibold">
            {d.minorista.trim() ? "El precio por mayor vale desde" : "Se vende desde"}
            <input
              className={`${estilos.campo} w-20! text-center`} inputMode="numeric" autoComplete="off" maxLength={4} value={d.minimoMayorista}
              onChange={(e) => cambiar({ minimoMayorista: e.target.value })}
            />
            prendas de este producto
          </label>}
          {conPeso && <label className={estilos.etiqueta}>
            Peso en gramos (opcional)
            <input className={`${estilos.campo} max-w-40`} inputMode="numeric" autoComplete="off" maxLength={6} value={d.peso} onChange={(e) => cambiar({ peso: e.target.value })} />
            <span className="text-sm font-normal text-tinta-suave">Sirve para calcular el envío. Si lo dejás vacío, usamos el de su categoría, que está en Ajustes.</span>
          </label>}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Fotos activas={fotosActivas} medios={d.medios} alSubir={setSubiendo} alCambiar={(f) => { setD((x) => ({ ...x, medios: f(x.medios) })); setTocado(true); }} />
          <div className="flex items-center gap-3">
            <Interruptor encendido={d.visible} nombre="Se ve en la tienda" alCambiar={(v) => cambiar({ visible: v })} />
            <span aria-hidden className="font-semibold">{d.visible ? "Se ve en la tienda" : "Oculto en la tienda"}</span>
          </div>
          <div className="flex items-center gap-3">
            <Interruptor encendido={d.destacado} nombre="Destacado en el inicio" alCambiar={(v) => cambiar({ destacado: v })} />
            <span aria-hidden className="font-semibold">{d.destacado ? "Destacado en el inicio" : "Sin destacar en el inicio"}</span>
          </div>
        </div>
      </div>

      <TallesYColores talles={d.talles} colores={d.colores} noHay={d.noHay} alCambiar={cambiar} />

      <div className="flex flex-col items-start gap-4 border-t border-linea pt-6">
        {error && <p ref={aviso} role="alert" className={estilos.error}>{error.texto}</p>}
        <BotonGuardar guardando={guardando} subiendo={subiendo} generando={generando} />
      </div>

      {id && (
        <div className="mt-8 border-t border-linea pt-6">
          <Eliminar id={id} nombre={inicial.nombre} deshabilitado={guardando || subiendo || generando} />
        </div>
      )}
    </form>
  );
}

function BotonGuardar({ guardando, subiendo, generando }: { guardando: boolean; subiendo: boolean; generando: boolean }) {
  return (
    <button className={`${estilos.principal} grow md:grow-0`} disabled={guardando || subiendo || generando}>
      {subiendo ? "Subiendo fotos…" : generando ? "Generando texto…" : guardando ? "Guardando…" : "Guardar cambios"}
    </button>
  );
}

function NuevaCategoria({ alCrear }: { alCrear: (c: Categoria) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function crear() {
    if (!nombre.trim() || ocupado) return;
    setOcupado(true);
    try {
      const r = await crearCategoria(nombre);
      if (r.error === null) {
        alCrear(r.categoria);
        setNombre("");
        setAbierto(false);
      }
      setError(r.error);
    } catch {
      setError("No se pudo crear. Revisá tu conexión y probá de nuevo.");
    }
    setOcupado(false);
  }

  if (!abierto) return <button type="button" className="self-start py-2 underline" onClick={() => setAbierto(true)}>Agregar una categoría</button>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          autoFocus aria-label="Nombre de la categoría nueva" placeholder="Por ejemplo, Camperas" className={estilos.campo} maxLength={40} value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void crear(); } }}
        />
        <button type="button" className={estilos.secundario} disabled={ocupado || !nombre.trim()} onClick={crear}>Agregar</button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
    </div>
  );
}
