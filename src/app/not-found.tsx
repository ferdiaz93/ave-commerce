import Link from "next/link";
import { estilos } from "./estilos";

export default function NoEncontrada() {
  return (
    <main className="flex min-h-svh flex-col items-start justify-center gap-5 px-4 lg:px-24">
      <p className="text-4xl font-bold tracking-tight">ave</p>
      <h1 className={estilos.titulo}>No encontramos esa página</h1>
      <p>Puede que la prenda ya no esté en la tienda.</p>
      <Link href="/ropa" className={estilos.principal}>Ver toda la ropa</Link>
    </main>
  );
}
