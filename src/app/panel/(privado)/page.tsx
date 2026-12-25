import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/sesion";
import { salir } from "../acciones";

export const metadata: Metadata = { title: "Panel" };

export default async function PaginaPanel() {
  const { email } = await exigirAdmin();
  return (
    <>
      <header className="flex h-20 items-center justify-between border-b border-linea px-4 md:px-24">
        <p className="text-4xl font-bold tracking-tight">ave</p>
        <form action={salir}>
          <button className="py-2 underline">Cerrar sesión</button>
        </form>
      </header>
      <main className="flex flex-col gap-2 px-4 py-10 md:px-24">
        <h1 className="text-3xl font-bold tracking-tight">Ya estás en el panel</h1>
        <p className="text-tinta-suave">Ingresaste como {email}. Acá van a aparecer tus productos y pedidos.</p>
      </main>
    </>
  );
}
