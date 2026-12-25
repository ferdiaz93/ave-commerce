"use client";

import { useRef, useState } from "react";
import { miniatura } from "@/lib/medios";
import type { Medio } from "@/lib/producto";
import { estilos } from "../../estilos";
import { pedirPermisoDeSubida } from "./acciones";

const MAXIMO = 20;
const LADO_MAXIMO = 2000;
const MB = 1024 * 1024;

/** Achica la foto antes de subirla. Si el navegador no puede leerla, sube la original. */
async function comprimir(archivo: File): Promise<Blob> {
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const ctx = lienzo.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close();
    const chica = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", 0.85));
    return chica && (escala < 1 || chica.size < archivo.size) ? chica : archivo;
  } catch {
    return archivo;
  }
}

async function subir(archivo: File): Promise<Medio> {
  const esVideo = archivo.type.startsWith("video/");
  const contenido = esVideo ? archivo : await comprimir(archivo);
  if (contenido.size > (esVideo ? 50 : 10) * MB) throw new Error(`${archivo.name} pesa demasiado. El máximo es ${esVideo ? "50 MB por video" : "10 MB por foto"}.`);
  const permiso = await pedirPermisoDeSubida();
  if (!permiso) throw new Error("La carga de fotos todavía no está configurada.");
  const cuerpo = new FormData();
  for (const [k, v] of Object.entries(permiso.campos)) cuerpo.append(k, String(v));
  cuerpo.append("file", contenido, archivo.name);
  const r = await fetch(permiso.url, { method: "POST", body: cuerpo });
  if (!r.ok) throw new Error(`No se pudo subir ${archivo.name}. Probá de nuevo o usá otro archivo.`);
  const j = (await r.json()) as { public_id: string; version: number; signature: string; resource_type: string };
  return { cloudinary_id: j.public_id, tipo: j.resource_type === "video" ? "video" : "foto", comprobante: { version: j.version, firma: j.signature } };
}

export function Fotos({ medios, alCambiar, alSubir, activas }: {
  medios: Medio[]; alCambiar: (f: (m: Medio[]) => Medio[]) => void; alSubir: (v: boolean) => void; activas: boolean;
}) {
  const [errores, setErrores] = useState<string[]>([]);
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(null);
  const [encima, setEncima] = useState(false);
  const arrastrada = useRef<number | null>(null);
  const selector = useRef<HTMLInputElement>(null);

  async function cargar(lista: FileList | null) {
    if (!lista?.length || progreso) return;
    const problemas: string[] = [];
    let archivos = [...lista].filter((a) => {
      const sirve = /^(image|video)\//.test(a.type) || /\.(heic|heif)$/i.test(a.name);
      if (!sirve) problemas.push(`${a.name} no es una foto ni un video.`);
      return sirve;
    });
    const lugar = MAXIMO - medios.length;
    if (archivos.length > lugar) {
      problemas.push(`Se pueden cargar hasta ${MAXIMO} fotos y videos por producto.`);
      archivos = archivos.slice(0, lugar);
    }
    setProgreso({ hechas: 0, total: archivos.length });
    alSubir(true);
    // De a una, para no trabar conexiones lentas y respetar el orden elegido.
    for (const [i, a] of archivos.entries()) {
      try {
        const medio = await subir(a);
        alCambiar((m) => [...m, medio]);
      } catch (e) {
        problemas.push(e instanceof TypeError || !(e instanceof Error) ? `No se pudo subir ${a.name}. Revisá tu conexión.` : e.message);
      }
      setProgreso({ hechas: i + 1, total: archivos.length });
    }
    setProgreso(null);
    alSubir(false);
    setErrores(problemas);
  }

  function mover(desde: number, hasta: number) {
    if (hasta < 0 || hasta >= medios.length || desde === hasta) return;
    alCambiar((m) => {
      const copia = [...m];
      copia.splice(hasta, 0, ...copia.splice(desde, 1));
      return copia;
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold">Fotos y video</h2>
      {activas ? (
        <div
          onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }}
          onDragLeave={() => setEncima(false)}
          onDrop={(e) => { e.preventDefault(); setEncima(false); void cargar(e.dataTransfer.files); }}
          className={`flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-tinta-suave px-5 py-7 text-center ${encima ? "bg-celeste" : "bg-niebla"}`}
        >
          <p role="status">{progreso ? `Subiendo ${Math.min(progreso.hechas + 1, progreso.total)} de ${progreso.total}…` : "Arrastrá las fotos o el video acá"}</p>
          <button type="button" className={estilos.secundario} disabled={!!progreso} onClick={() => selector.current?.click()}>Elegir archivos</button>
          <input ref={selector} type="file" hidden multiple accept="image/*,video/*,.heic,.heif" onChange={(e) => { void cargar(e.target.files).finally(() => { if (selector.current) selector.current.value = ""; }); }} />
        </div>
      ) : (
        <p className="rounded-lg bg-niebla px-4 py-3">La carga de fotos todavía no está configurada. Podés guardar el producto y agregarlas después.</p>
      )}
      {errores.length > 0 && <ul role="alert" className={estilos.error}>{errores.map((e) => <li key={e}>{e}</li>)}</ul>}
      {medios.length > 0 && (
        <>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3">
            {medios.map((m, i) => {
              const nombre = `${m.tipo === "video" ? "video" : "foto"} ${i + 1}`;
              return (
                <li
                  key={m.cloudinary_id} draggable className="flex cursor-grab flex-col gap-1"
                  onDragStart={(e) => { arrastrada.current = i; e.dataTransfer.effectAllowed = "move"; }}
                  onDragEnd={() => { arrastrada.current = null; }}
                  onDragOver={(e) => { if (arrastrada.current !== null) e.preventDefault(); }}
                  onDrop={(e) => { if (arrastrada.current !== null) { e.preventDefault(); mover(arrastrada.current, i); } }}
                >
                  <div className="relative aspect-[5/6] overflow-hidden bg-niebla">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la miniatura optimizada */}
                    <img src={miniatura(m, 240, 288)} alt={nombre} draggable={false} className="size-full object-cover" />
                    {(i === 0 || m.tipo === "video") && <span className="absolute inset-x-0 bottom-0 bg-tinta px-2 py-1 text-sm text-blanco">{i === 0 ? "Principal" : "Video"}</span>}
                  </div>
                  <div className="flex justify-between">
                    <button type="button" className="size-9 text-xl disabled:opacity-30" aria-label={`Mover antes la ${nombre}`} disabled={i === 0} onClick={() => mover(i, i - 1)}>‹</button>
                    <button type="button" className="size-9 text-xl" aria-label={`Quitar la ${nombre}`} onClick={() => alCambiar((l) => l.filter((x) => x !== m))}>×</button>
                    <button type="button" className="size-9 text-xl disabled:opacity-30" aria-label={`Mover después la ${nombre}`} disabled={i === medios.length - 1} onClick={() => mover(i, i + 1)}>›</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-tinta-suave">La primera foto es la que se ve en la tienda. Arrastralas o usá las flechas para cambiar el orden.</p>
        </>
      )}
    </section>
  );
}
