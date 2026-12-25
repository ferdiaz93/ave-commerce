"use client";

import { useRef, useState } from "react";
import { estilos } from "@/app/estilos";
import { revisarAjustes } from "@/lib/ajustes";
import { miniatura } from "@/lib/medios";
import type { Medio } from "@/lib/producto";
import { subir } from "../productos/subir";
import { guardarAjustes } from "./acciones";

export function FormularioAjustes({ inicial, fotosActivas }: {
  inicial: { alias: string; titular: string; titulo: string; foto: string | null }; fotosActivas: boolean;
}) {
  const [alias, setAlias] = useState(inicial.alias);
  const [titular, setTitular] = useState(inicial.titular);
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [foto, setFoto] = useState<Medio | null>(inicial.foto ? { cloudinary_id: inicial.foto, tipo: "foto" } : null);
  const [ocupado, setOcupado] = useState<"subiendo" | "guardando" | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const selector = useRef<HTMLInputElement>(null);

  async function elegirFoto(archivo: File | undefined) {
    if (!archivo) return;
    if (!archivo.type.startsWith("image/") && !/\.(heic|heif)$/i.test(archivo.name)) return setMensaje({ texto: `${archivo.name} no es una foto.`, error: true });
    setMensaje(null);
    setOcupado("subiendo");
    try {
      setFoto(await subir(archivo));
    } catch (e) {
      setMensaje({ texto: e instanceof Error && !(e instanceof TypeError) ? e.message : "No se pudo subir la foto. Revisá tu conexión.", error: true });
    }
    setOcupado(null);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const r = revisarAjustes({ alias, titular, titulo, foto });
    if ("error" in r) return setMensaje({ texto: r.error, error: true });
    setOcupado("guardando");
    setMensaje(null);
    let error: string | null = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";
    try {
      error = (await guardarAjustes(r.ajustes)).error;
    } catch {}
    setMensaje(error ? { texto: error, error: true } : { texto: "Guardaste los ajustes. En la tienda se ven en un minuto.", error: false });
    setOcupado(null);
  }

  return (
    <form onSubmit={guardar} className="flex max-w-xl flex-col gap-10">
      <fieldset className="flex min-w-0 flex-col gap-4" disabled={ocupado !== null}>
        <legend className={`${estilos.subtitulo} mb-4`}>Cobros por transferencia</legend>
        <label className={estilos.etiqueta}>
          Alias
          <input className={estilos.campo} value={alias} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setAlias(e.target.value)} />
          {!alias.trim() && <span className="text-sm font-normal text-tinta-suave">Sin alias, la tienda no ofrece pagar por transferencia.</span>}
        </label>
        <label className={estilos.etiqueta}>
          A nombre de
          <input className={estilos.campo} value={titular} maxLength={100} autoComplete="off" onChange={(e) => setTitular(e.target.value)} />
        </label>
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-4" disabled={ocupado !== null}>
        <legend className={`${estilos.subtitulo} mb-4`}>Inicio de la tienda</legend>
        <label className={estilos.etiqueta}>
          Título
          <input className={estilos.campo} value={titulo} maxLength={80} autoComplete="off" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <div className="flex flex-col gap-3">
          <p className="font-semibold">Foto</p>
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la miniatura optimizada
            <img src={miniatura(foto, 480, 480)} alt="Foto del inicio" width={240} height={240} className="size-60 rounded-lg bg-niebla object-cover" />
          ) : <p className="text-tinta-suave">Todavía no hay foto: se ve un dibujo.</p>}
          {fotosActivas ? (
            <div className="flex flex-wrap gap-3">
              <button type="button" className={estilos.secundario} onClick={() => selector.current?.click()}>{ocupado === "subiendo" ? "Subiendo…" : foto ? "Cambiar la foto" : "Elegir una foto"}</button>
              {foto && <button type="button" className="py-2 underline" onClick={() => setFoto(null)}>Quitar la foto</button>}
              <input ref={selector} type="file" hidden accept="image/*,.heic,.heif" onChange={(e) => { void elegirFoto(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          ) : <p className="rounded-lg bg-niebla px-4 py-3">La carga de fotos todavía no está configurada.</p>}
        </div>
      </fieldset>

      <div className="flex flex-col gap-4">
        {mensaje && <p role={mensaje.error ? "alert" : "status"} className={mensaje.error ? estilos.error : estilos.aviso}>{mensaje.texto}</p>}
        <button className={estilos.principal} disabled={ocupado !== null}>{ocupado === "guardando" ? "Guardando…" : "Guardar ajustes"}</button>
      </div>
    </form>
  );
}
