import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { estilos } from "@/app/estilos";
import { lineasDestino, NOMBRE_ENTREGA, type Destino, type Entrega } from "@/lib/envio";
import { celularWhatsapp, esId, type EstadoPedido, type ItemPedido, type MedioPago } from "@/lib/pedido";
import { mostrarPrecio } from "@/lib/precios";
import { exigirAdmin } from "@/lib/sesion";
import { Estado, mostrarFecha } from "../lista";
import { Acciones } from "./acciones-pedido";

export const metadata: Metadata = { title: "Pedido" };

type Registro = {
  id: string; numero: number; estado: EstadoPedido; medio_pago: MedioPago; total: number; devuelto: number;
  cliente_nombre: string; cliente_celular: string; cliente_email: string; numero_seguimiento: string | null;
  entrega: Entrega; destino: Destino | null; envio: number;
  pagado_en: string | null; creado_en: string; pedido_items: (ItemPedido & { id: string })[];
};

export default async function PaginaPedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();
  if (!esId(id)) notFound();
  const { data, error } = await supabase
    .from("pedidos")
    .select("id,numero,estado,medio_pago,total,devuelto,cliente_nombre,cliente_celular,cliente_email,numero_seguimiento,entrega,destino,envio,pagado_en,creado_en,pedido_items(id,producto_nombre,talle,color,precio_unitario,cantidad,lista_precios)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("No se pudo leer el pedido.", { cause: error });
  if (!data) notFound();
  const p = data as unknown as Registro;
  const saludo = `Hola ${p.cliente_nombre.split(" ")[0]}, te escribimos de ave por tu pedido ${p.numero}.`;
  const conMercadoPago = p.medio_pago === "mercado_pago";

  return (
    <>
      <div className="flex flex-col items-start gap-3">
        <Link href="/panel/pedidos" className="underline">Volver a pedidos</Link>
        <div className="flex flex-wrap items-center gap-3"><h1 className={estilos.titulo}>Pedido {p.numero}</h1><Estado estado={p.estado} /></div>
        <p className="text-tinta-suave">Entró el {mostrarFecha(p.creado_en)}</p>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-8">
          <Acciones pedido={{ id: p.id, estado: p.estado, medio_pago: p.medio_pago, pagado_en: p.pagado_en, total: p.total, devuelto: p.devuelto, seguimiento: p.numero_seguimiento }} />
          <section className="flex flex-col gap-3">
            <h2 className={estilos.subtitulo}>Prendas</h2>
            <ul className="border-t border-linea">
              {p.pedido_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 border-b border-linea py-3">
                  <span className="min-w-0 break-words">
                    <strong>{i.cantidad} x {i.producto_nombre}</strong>
                    <span className="block">{i.color}, talle {i.talle}</span>
                    <span className="block text-sm text-tinta-suave">{mostrarPrecio(i.precio_unitario)} cada una{i.lista_precios === "mayorista" && ", precio por mayor"}</span>
                  </span>
                  <span className="font-semibold">{mostrarPrecio(i.precio_unitario * i.cantidad)}</span>
                </li>
              ))}
            </ul>
            {p.envio > 0 && <p className="flex justify-between gap-4"><span>Envío</span><span>{mostrarPrecio(p.envio)}</span></p>}
            <p className="flex justify-between gap-4 text-xl font-bold"><span>Total</span><span>{mostrarPrecio(p.total)}</span></p>
            {p.devuelto > 0 && <p className="flex justify-between gap-4 font-semibold"><span>Devuelto al cliente</span><span>{mostrarPrecio(p.devuelto)}</span></p>}
          </section>
        </div>
        <section className="flex flex-col gap-4 rounded-lg bg-niebla p-5">
          <h2 className={estilos.subtitulo}>Cliente</h2>
          <dl className="flex flex-col gap-3">
            <div><dt className="text-sm text-tinta-suave">Nombre</dt><dd className="font-semibold break-words">{p.cliente_nombre}</dd></div>
            <div><dt className="text-sm text-tinta-suave">Celular</dt><dd>{p.cliente_celular}</dd></div>
            <div><dt className="text-sm text-tinta-suave">Email</dt><dd className="break-all">{p.cliente_email}</dd></div>
            <div>
              <dt className="text-sm text-tinta-suave">Entrega</dt>
              <dd className="break-words">{NOMBRE_ENTREGA[p.entrega]}{lineasDestino(p.destino).map((l) => <span key={l} className="block">{l}</span>)}</dd>
            </div>
            <div><dt className="text-sm text-tinta-suave">Pago</dt><dd>{conMercadoPago ? "Mercado Pago" : "Transferencia"}{p.pagado_en ? `, pagado el ${mostrarFecha(p.pagado_en)}` : ", sin pagar"}</dd></div>
          </dl>
          <a href={`https://wa.me/${celularWhatsapp(p.cliente_celular)}?text=${encodeURIComponent(saludo)}`} target="_blank" rel="noopener" className={estilos.secundario}>Escribirle por WhatsApp</a>
        </section>
      </div>
    </>
  );
}
