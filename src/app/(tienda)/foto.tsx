import { miniatura } from "@/lib/medios";
import type { Medio } from "@/lib/producto";

/** Foto vertical 4:5, en dos tamaños para que el celular baje la justa. */
export function Foto({ medio, alt, ancho, sizes, prioridad }: {
  medio: Pick<Medio, "cloudinary_id" | "tipo"> | undefined; alt: string; ancho: number; sizes: string; prioridad?: boolean;
}) {
  if (!medio)
    return <div className="flex aspect-[4/5] w-full items-center justify-center bg-niebla text-3xl font-bold tracking-tight text-linea" aria-hidden>ave</div>;
  const url = (a: number) => miniatura(medio, a, Math.round(a * 1.25));
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary ya entrega cada tamaño optimizado
    <img
      src={url(ancho)} srcSet={`${url(ancho)} ${ancho}w, ${url(ancho * 2)} ${ancho * 2}w`} sizes={sizes} alt={alt}
      width={ancho} height={Math.round(ancho * 1.25)} loading={prioridad ? "eager" : "lazy"} fetchPriority={prioridad ? "high" : undefined}
      className="aspect-[4/5] w-full bg-niebla object-cover"
    />
  );
}
