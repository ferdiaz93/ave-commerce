"use client";

export function Interruptor({ encendido, nombre, alCambiar, ocupado }: {
  encendido: boolean; nombre: string; alCambiar: (v: boolean) => void; ocupado?: boolean;
}) {
  return (
    <button
      type="button" role="switch" aria-checked={encendido} aria-label={nombre} disabled={ocupado}
      onClick={() => alCambiar(!encendido)}
      className={`flex h-[30px] w-13 shrink-0 items-center rounded-full p-[3px] transition-colors ${encendido ? "bg-tinta" : "bg-tinta-suave"}`}
    >
      <span className={`size-6 rounded-full bg-blanco transition-transform motion-reduce:transition-none ${encendido ? "translate-x-[22px]" : ""}`} />
    </button>
  );
}
