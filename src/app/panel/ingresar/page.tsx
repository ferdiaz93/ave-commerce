import type { Metadata } from "next";
import { FormularioIngreso } from "./formulario";

export const metadata: Metadata = { title: "Ingresar al panel" };

export default function PaginaIngreso() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-4 py-16">
      <p className="text-4xl font-bold tracking-tight">ave</p>
      <h1 className="text-3xl font-bold tracking-tight">Ingresar al panel</h1>
      <FormularioIngreso />
    </main>
  );
}
