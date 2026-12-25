import { exigirAdmin } from "@/lib/sesion";
import { salir } from "../acciones";
import { Menu } from "./menu";

export default async function LayoutPrivado({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linea px-4 py-3 md:h-20 md:gap-10 md:py-0 lg:px-24">
        <p className="flex-1 text-4xl font-bold tracking-tight md:flex-none">ave</p>
        <Menu />
        <a href="/" target="_blank" className="py-2 underline"><span className="hidden sm:inline">Ver mi </span><span className="capitalize sm:normal-case">tienda</span></a>
        <form action={salir}>
          <button className="py-2 underline">Cerrar sesión</button>
        </form>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-7 px-4 pt-8 pb-20 md:pt-10 lg:px-24">{children}</main>
    </>
  );
}
