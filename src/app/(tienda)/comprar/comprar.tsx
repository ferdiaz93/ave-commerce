"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { estilos } from "@/app/estilos";
import { calcularCarrito, type ProductoCarrito } from "@/lib/carrito";
import type { MedioPago } from "@/lib/pedido";
import { mostrarPrecio } from "@/lib/precios";
import { linkWhatsapp } from "@/lib/sitio";
import { useRenglones, vaciarCarrito } from "@/lib/usar-carrito";

const MEDIOS: Record<MedioPago, { titulo: string; detalle: string }> = {
  mercado_pago: { titulo: "Mercado Pago", detalle: "Tarjeta, dinero en cuenta o efectivo. No hace falta tener cuenta." },
  transferencia: { titulo: "Transferencia", detalle: "Te mostramos el alias al confirmar el pedido." },
};

export function Comprar({ catalogoInicial, medios }: { catalogoInicial: ProductoCarrito[]; medios: MedioPago[] }) {
  const router = useRouter();
  const renglones = useRenglones();
  const [catalogo, setCatalogo] = useState(catalogoInicial);
  const [medio, setMedio] = useState<MedioPago | undefined>(medios[0]);
  const [estado, setEstado] = useState<"" | "enviando" | "listo">("");
  const [error, setError] = useState<{ texto: string } | null>(null);
  const alerta = useRef<HTMLParagraphElement>(null);
  // Identifica este intento: si se corta la conexión y se reintenta, no se duplica el pedido.
  const intento = useRef<string | null>(null);

  useEffect(() => {
    if (error) alerta.current?.scrollIntoView({ block: "center" });
  }, [error]);

  // Al volver "atrás" desde Mercado Pago, el navegador puede mostrar esta pantalla congelada.
  useEffect(() => {
    const volver = (e: PageTransitionEvent) => e.persisted && window.location.reload();
    window.addEventListener("pageshow", volver);
    return () => window.removeEventListener("pageshow", volver);
  }, []);

  const c = calcularCarrito(renglones, catalogo);

  if (estado === "listo") return <p role="status">Un momento, estamos preparando tu pedido…</p>;
  if (!c.cantidad)
    return (
      <div className="flex flex-col items-start gap-5">
        <p>{c.noDisponibles.length ? "Las prendas de tu carrito ya no están disponibles." : "Todavía no agregaste nada."}</p>
        <Link href="/ropa" className={estilos.principal}>Ver toda la ropa</Link>
      </div>
    );
  if (!medios.length) {
    const whatsapp = linkWhatsapp("Hola, quiero hacer una compra.");
    return (
      <div className="flex flex-col items-start gap-5">
        <p>Por ahora no podemos cobrar en la tienda. Escribinos y terminamos la compra por WhatsApp.</p>
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener" className={estilos.principal}>Escribir por WhatsApp</a>}
      </div>
    );
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setEstado("enviando");
    setError(null);
    intento.current ??= crypto.randomUUID();
    try {
      const r = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: intento.current, medio, total: c.total,
          nombre: datos.get("nombre"), celular: datos.get("celular"), email: datos.get("email"),
          renglones: c.productos.flatMap((g) => g.renglones),
        }),
      });
      const x = (await r.json()) as { id?: string; url?: string | null; error?: string; catalogo?: ProductoCarrito[] };
      if (x.id) {
        setEstado("listo");
        vaciarCarrito();
        const destino = `/pedido?id=${x.id}`;
        if (!x.url) return router.replace(destino);
        // Así, si vuelve "atrás" desde Mercado Pago, cae en su pedido y no en un carrito vacío.
        window.history.replaceState(null, "", destino);
        window.location.assign(x.url);
        return;
      }
      intento.current = null;
      if (x.catalogo) setCatalogo(x.catalogo);
      setError({ texto: x.error ?? "No pudimos guardar el pedido. Probá de nuevo en un minuto." });
    } catch {
      setError({ texto: "No pudimos guardar el pedido. Revisá tu conexión y probá de nuevo." });
    }
    setEstado("");
  }

  return (
    <form onSubmit={enviar} onChange={() => { intento.current = null; }} className="flex flex-col gap-8">
      <section className="flex flex-col gap-3 rounded-lg bg-niebla p-4">
        <h2 className="text-[19px] leading-6 font-semibold">Tu pedido</h2>
        <ul className="flex flex-col gap-2">
          {c.productos.flatMap((g) => g.renglones.map((r) => (
            <li key={`${g.producto.id}${r.color}${r.talle}`} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">
                {r.cantidad} x {g.producto.nombre}
                <span className="block text-sm text-tinta-suave">{r.color}, talle {r.talle}{g.esPorMayor && ", precio por mayor"}</span>
              </span>
              <span>{mostrarPrecio(g.unitario * r.cantidad)}</span>
            </li>
          )))}
        </ul>
        {c.noDisponibles.map(({ renglon: r, nombre }) => (
          <p key={`${r.productoId}${r.color}${r.talle}`} className="font-semibold">{nombre ?? "Una prenda"} ({r.color.toLowerCase()}, talle {r.talle}) ya no está disponible y no va en este pedido.</p>
        ))}
        <p className="flex justify-between gap-4 border-t border-linea pt-3 text-[19px] leading-6 font-semibold"><span>Total</span><span>{mostrarPrecio(c.total)}</span></p>
        <Link href="/carrito" className="self-start py-1 underline">Cambiar algo</Link>
      </section>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-[19px] leading-6 font-semibold">Tus datos</legend>
        <label className={estilos.etiqueta}>Nombre y apellido<input name="nombre" autoComplete="name" required maxLength={100} className={estilos.campo} /></label>
        <label className={estilos.etiqueta}>
          Celular
          <input name="celular" type="tel" autoComplete="tel" required maxLength={30} aria-describedby="ayuda-celular" className={estilos.campo} />
          <span id="ayuda-celular" className="text-sm font-normal text-tinta-suave">Con la característica. Te escribimos por WhatsApp para coordinar la entrega.</span>
        </label>
        <label className={estilos.etiqueta}>Email<input name="email" type="email" autoComplete="email" required maxLength={128} className={estilos.campo} /></label>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-[19px] leading-6 font-semibold">Cómo querés pagar</legend>
        {medios.map((m) => (
          <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-lg border-[1.5px] p-4 ${m === medio ? "border-tinta" : "border-linea"}`}>
            <input type="radio" name="medio" value={m} checked={m === medio} onChange={() => setMedio(m)} className="mt-1 size-5 shrink-0 accent-tinta" />
            <span><span className="block font-semibold">{MEDIOS[m].titulo}</span><span className="text-sm text-tinta-suave">{MEDIOS[m].detalle}</span></span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-3">
        <p ref={alerta} role="alert" className={error ? estilos.error : "hidden"}>{error?.texto}</p>
        <button disabled={estado === "enviando"} className={estilos.principal}>
          {estado === "enviando" ? "Un momento…" : medio === "mercado_pago" ? `Pagar ${mostrarPrecio(c.total)}` : "Confirmar el pedido"}
        </button>
        <p className="text-sm text-tinta-suave">El envío no está incluido. Usamos tus datos solo para este pedido.</p>
      </div>
    </form>
  );
}
