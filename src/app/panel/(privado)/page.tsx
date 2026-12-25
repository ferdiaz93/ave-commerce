import type { Metadata } from "next";
import Link from "next/link";
import { estilos } from "@/app/estilos";
import { mostrarPrecio } from "@/lib/precios";
import { exigirAdmin } from "@/lib/sesion";
import { COLUMNAS_LISTA, ListaPedidos, type PedidoEnLista } from "./pedidos/lista";

export const metadata: Metadata = { title: "Inicio" };

export default async function PaginaPanel() {
  const { supabase } = await exigirAdmin();
  const [resumen, pendientes] = await Promise.all([
    supabase.rpc("resumen_pedidos"),
    // Primero lo que espera hace más tiempo.
    supabase.from("pedidos").select(COLUMNAS_LISTA).eq("estado", "pagado").order("numero").limit(5),
  ]);
  if (resumen.error || pendientes.error) throw new Error("No se pudo leer el resumen.", { cause: resumen.error ?? pendientes.error });
  const [r] = resumen.data as { ventas: number; envios: number; vendidos: number; para_entregar: number; transferencias: number }[];
  const lista = pendientes.data as unknown as PedidoEnLista[];
  const mes = new Date().toLocaleDateString("es-AR", { month: "long", timeZone: "America/Argentina/Buenos_Aires" });

  return (
    <>
      <h1 className={estilos.titulo}>Inicio</h1>
      <ul className="grid gap-4 md:grid-cols-3">
        <Dato href="/panel/pedidos?ver=para-entregar" texto="Para entregar" valor={r.para_entregar} detalle={r.para_entregar === 1 ? "pedido pagado" : "pedidos pagados"} fondo="bg-benteveo" />
        <Dato href="/panel/pedidos?ver=transferencias" texto="Transferencias por confirmar" valor={r.transferencias} detalle={r.transferencias === 1 ? "pedido" : "pedidos"} fondo="bg-celeste" />
        <Dato texto={`Ventas de ${mes}`} valor={mostrarPrecio(r.ventas)} detalle={`${r.vendidos === 1 ? "en 1 pedido" : `en ${r.vendidos} pedidos`}${r.envios ? `, sin contar ${mostrarPrecio(r.envios)} de envíos` : ""}`} fondo="bg-niebla" />
      </ul>
      <section className="flex flex-col gap-3">
        <h2 className={estilos.subtitulo}>Para entregar</h2>
        {lista.length ? <ListaPedidos pedidos={lista} /> : <p>No tenés pedidos para entregar.</p>}
        {r.para_entregar > lista.length && <Link href="/panel/pedidos?ver=para-entregar" className={`${estilos.secundario} self-start`}>Ver los {r.para_entregar}</Link>}
      </section>
    </>
  );
}

function Dato({ texto, valor, detalle, fondo, href }: { texto: string; valor: string | number; detalle: string; fondo: string; href?: string }) {
  const contenido = (
    <>
      <span className="font-semibold">{texto}</span>
      <span className="text-4xl font-bold tracking-tight break-words">{valor}</span>
      <span>{detalle}</span>
    </>
  );
  const clase = `flex h-full flex-col gap-1 rounded-lg p-5 ${fondo}`;
  return <li>{href ? <Link href={href} className={`${clase} hover:underline`}>{contenido}</Link> : <div className={clase}>{contenido}</div>}</li>;
}
