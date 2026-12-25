"use client";

import Link from "next/link";
import { useRef } from "react";

type Enlace = { href: string; texto: string };

export function Menu({ ropa, paginas }: { ropa: Enlace[]; paginas: Enlace[] }) {
  const ventana = useRef<HTMLDialogElement>(null);
  const cerrar = () => ventana.current?.close();
  return (
    <div>
      <button type="button" aria-label="Abrir el menú" className="-ml-3 flex size-12 items-center justify-center" onClick={() => ventana.current?.showModal()}>
        <Trazo d="M4 7H20M4 12H20M4 17H14" />
      </button>
      <dialog
        ref={ventana} aria-label="Menú" onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
        className="m-0 h-dvh max-h-none w-full max-w-sm bg-blanco text-tinta backdrop:bg-tinta/50"
      >
        <nav className="flex min-h-full flex-col gap-8 px-4 pt-2 pb-10 lg:pl-24">
          <button type="button" aria-label="Cerrar el menú" className="-ml-3 flex size-12 items-center justify-center" onClick={cerrar}>
            <Trazo d="M6 6L18 18M18 6L6 18" />
          </button>
          <ul className="flex flex-col">
            {ropa.map((e) => <li key={e.href}><Link href={e.href} onClick={cerrar} className="block py-2 text-[28px] leading-8 font-bold tracking-tight">{e.texto}</Link></li>)}
          </ul>
          <ul className="flex flex-col border-t border-linea pt-6">
            {paginas.map((e) => <li key={e.href}><Link href={e.href} onClick={cerrar} className="block py-2">{e.texto}</Link></li>)}
          </ul>
        </nav>
      </dialog>
    </div>
  );
}

export function Trazo({ d }: { d: string }) {
  return (
    <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  );
}
