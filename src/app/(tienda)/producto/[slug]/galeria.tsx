"use client";

import { useState } from "react";
import { miniatura, urlVideo } from "@/lib/medios";
import type { Medio } from "@/lib/producto";
import { Foto } from "../../foto";

export function Galeria({ nombre, medios }: { nombre: string; medios: Pick<Medio, "cloudinary_id" | "tipo">[] }) {
  const [elegido, setElegido] = useState(0);
  const medio = medios[elegido];
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-br-[160px] md:rounded-bl-none">
        {medio?.tipo === "video" ? (
          <video key={medio.cloudinary_id} src={urlVideo(medio)} poster={miniatura(medio, 800, 1000)} controls playsInline preload="none" aria-label={`Video de ${nombre}`} className="aspect-[4/5] w-full bg-niebla object-contain" />
        ) : (
          <Foto key={medio?.cloudinary_id} medio={medio} alt={nombre} ancho={800} sizes="(min-width: 768px) 50vw, 100vw" prioridad />
        )}
      </div>
      {medios.length > 1 && (
        <ul className="flex flex-wrap gap-2 px-4 md:px-0">
          {medios.map((m, i) => (
            <li key={m.cloudinary_id}>
              <button
                type="button" aria-label={`Ver ${m.tipo === "video" ? "el video" : `la foto ${i + 1}`}`} aria-pressed={i === elegido} onClick={() => setElegido(i)}
                className={`relative block h-20 w-16 overflow-hidden rounded-lg border-2 ${i === elegido ? "border-tinta" : "border-transparent"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega la miniatura optimizada */}
                <img src={miniatura(m, 128, 160)} alt="" className="size-full object-cover" />
                {m.tipo === "video" && <span className="absolute inset-x-0 bottom-0 bg-tinta text-xs leading-5 text-blanco">Video</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
