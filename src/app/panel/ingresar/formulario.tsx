"use client";

import { useActionState } from "react";
import { ingresar } from "../acciones";

const campo = "h-13 w-full rounded-lg border border-tinta-suave bg-blanco px-4";

export function FormularioIngreso() {
  const [estado, accion, enviando] = useActionState(ingresar, null);
  return (
    <form action={accion} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5 font-semibold">
        Email
        <input className={`${campo} font-normal`} name="email" type="email" autoComplete="username" required defaultValue={estado?.email} key={estado?.email} />
      </label>
      <label className="flex flex-col gap-1.5 font-semibold">
        Contraseña
        <input className={`${campo} font-normal`} name="password" type="password" autoComplete="current-password" required />
      </label>
      <p role="alert" className="font-semibold empty:hidden">{estado?.error}</p>
      <button disabled={enviando} className="h-13 rounded-lg bg-tinta font-semibold text-blanco disabled:opacity-70">
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
