import Link from "next/link";
import { exigirAdmin } from "@/lib/sesion";
import { salir } from "../acciones";

export default async function LayoutPrivado({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return (
    <>
      <header className="flex h-20 items-center gap-4 border-b border-linea px-4 md:gap-10 lg:px-24">
        <p className="text-4xl font-bold tracking-tight">ave</p>
        <nav className="flex-1">
          <Link href="/panel/productos" className="inline-flex rounded-lg bg-celeste px-4 py-2.5 font-semibold">Productos</Link>
        </nav>
        <a href="/" target="_blank" className="py-2 underline"><span className="hidden sm:inline">Ver mi </span><span className="capitalize sm:normal-case">tienda</span></a>
        <form action={salir}>
          <button className="py-2 underline">Cerrar sesión</button>
        </form>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-7 px-4 pt-8 pb-20 md:pt-10 lg:px-24">{children}</main>
    </>
  );
}
