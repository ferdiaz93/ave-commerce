import type { Metadata } from "next";
import { Suspense } from "react";
import { Pedido } from "./pedido";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false }, referrer: "no-referrer" };

// La página es fija y sale de caché; el pedido lo pide el navegador.
export default function PaginaPedido() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-4 pb-14 md:pt-8">
      <Suspense fallback={<p>Buscando tu pedido…</p>}><Pedido /></Suspense>
    </div>
  );
}
