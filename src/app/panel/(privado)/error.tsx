"use client";

import { estilos } from "@/app/estilos";

export default function ErrorPanel({ error }: { error: Error & { digest?: string } }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className={estilos.titulo}>No pudimos cargar esta pantalla</h1>
      <p>Revisá tu conexión y volvé a intentarlo. Lo que ya guardaste no se perdió.</p>
      <button className={estilos.principal} onClick={() => window.location.reload()}>Volver a intentar</button>
      {error.digest && <p className="text-sm text-tinta-suave">Código para soporte: {error.digest}</p>}
    </div>
  );
}
