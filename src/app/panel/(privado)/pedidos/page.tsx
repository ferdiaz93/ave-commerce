import type { Metadata } from "next";
import Link from "next/link";
import { estilos } from "@/app/estilos";
import type { EstadoPedido } from "@/lib/pedido";
import { exigirAdmin } from "@/lib/sesion";
import { COLUMNAS_LISTA, ListaPedidos, type PedidoEnLista } from "./lista";

export const metadata: Metadata = { title: "Pedidos" };

const POR_PAGINA = 50;
const FILTROS: { ver: string; texto: string; estado?: EstadoPedido; vacio: string }[] = [
  { ver: "", texto: "Todos", vacio: "Todavía no entró ningún pedido." },
  { ver: "para-entregar", texto: "Para entregar", estado: "pagado", vacio: "No tenés pedidos para entregar." },
  { ver: "transferencias", texto: "Transferencias por confirmar", estado: "esperando_pago", vacio: "No hay transferencias por confirmar." },
  { ver: "sin-terminar", texto: "Sin terminar de pagar", estado: "esperando_pago", vacio: "No hay pagos de Mercado Pago a medio hacer." },
  { ver: "enviados", texto: "Enviados", estado: "enviado", vacio: "No hay pedidos en camino." },
  { ver: "entregados", texto: "Entregados", estado: "entregado", vacio: "Todavía no marcaste pedidos como entregados." },
  { ver: "cancelados", texto: "Cancelados", estado: "cancelado", vacio: "No hay pedidos cancelados." },
];

export default async function PaginaPedidos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { ver, antes } = await searchParams;
  const { supabase } = await exigirAdmin();
  const filtro = FILTROS.find((f) => f.ver === ver) ?? FILTROS[0];
  let consulta = supabase.from("pedidos").select(COLUMNAS_LISTA).order("numero", { ascending: false }).limit(POR_PAGINA + 1);
  if (filtro.estado) consulta = consulta.eq("estado", filtro.estado);
  if (filtro.estado === "esperando_pago") consulta = consulta.eq("medio_pago", filtro.ver === "transferencias" ? "transferencia" : "mercado_pago");
  if (typeof antes === "string" && /^\d{1,12}$/.test(antes)) consulta = consulta.lt("numero", Number(antes));
  const { data, error } = await consulta;
  if (error) throw new Error("No se pudieron leer los pedidos.", { cause: error });
  const pedidos = (data as unknown as PedidoEnLista[]).slice(0, POR_PAGINA);
  const link = (v: string, a?: number) => `/panel/pedidos?${new URLSearchParams({ ...(v && { ver: v }), ...(a && { antes: String(a) }) })}`.replace(/\?$/, "");

  return (
    <>
      <h1 className={estilos.titulo}>Pedidos</h1>
      <nav aria-label="Filtrar pedidos" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link key={f.ver} href={link(f.ver)} aria-current={f === filtro ? "page" : undefined} className={`${estilos.ficha} ${f === filtro ? estilos.fichaElegida : estilos.fichaNormal}`}>{f.texto}</Link>
        ))}
      </nav>
      {pedidos.length ? <ListaPedidos pedidos={pedidos} /> : <p className="text-lg">{antes ? "No hay pedidos más viejos." : filtro.vacio}</p>}
      {data.length > POR_PAGINA && <Link href={link(filtro.ver, pedidos.at(-1)!.numero)} className={`${estilos.secundario} self-start`}>Ver más viejos</Link>}
    </>
  );
}
