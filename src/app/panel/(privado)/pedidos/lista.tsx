import Link from "next/link";
import { NOMBRE_ESTADO, type EstadoPedido, type MedioPago } from "@/lib/pedido";
import { mostrarPrecio } from "@/lib/precios";

export const COLUMNAS_LISTA = "id,numero,estado,medio_pago,total,devuelto,cliente_nombre,creado_en,pedido_items(cantidad)";
export type PedidoEnLista = {
  id: string; numero: number; estado: EstadoPedido; medio_pago: MedioPago; total: number; devuelto: number;
  cliente_nombre: string; creado_en: string; pedido_items: { cantidad: number }[];
};

const FONDO: Record<EstadoPedido, string> = {
  esperando_pago: "bg-celeste", pagado: "bg-benteveo", enviado: "bg-niebla", entregado: "bg-niebla", cancelado: "bg-niebla text-tinta-suave",
};

export const mostrarFecha = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

export function Estado({ estado }: { estado: EstadoPedido }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${FONDO[estado]}`}>{NOMBRE_ESTADO[estado]}</span>;
}

export function ListaPedidos({ pedidos }: { pedidos: PedidoEnLista[] }) {
  return (
    <ul className="border-t border-linea">
      {pedidos.map((p) => {
        const prendas = p.pedido_items.reduce((t, i) => t + i.cantidad, 0);
        return (
          <li key={p.id} className="border-b border-linea">
            <Link href={`/panel/pedidos/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-4 hover:bg-niebla md:grid-cols-[1fr_180px_120px_150px] md:px-3">
              <span className="min-w-0">
                <span className="block font-semibold break-words">{p.numero}, {p.cliente_nombre}</span>
                <span className="block text-sm text-tinta-suave">{mostrarFecha(p.creado_en)}, {prendas === 1 ? "1 prenda" : `${prendas} prendas`}</span>
              </span>
              <span className="order-3 text-sm text-tinta-suave md:order-none">{p.medio_pago === "mercado_pago" ? "Mercado Pago" : "Transferencia"}{p.devuelto > 0 && ", con devolución"}</span>
              <span className="text-right font-semibold md:text-left">{mostrarPrecio(p.total)}</span>
              <span className="order-4 text-right md:order-none md:text-left"><Estado estado={p.estado} /></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
