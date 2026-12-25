import Link from "next/link";
import { estilos } from "@/app/estilos";
import { leerTienda } from "@/lib/tienda";
import { Foto } from "./foto";
import { GRILLA, paraTarjeta, Tarjeta } from "./tarjeta";

const PASOS = [
  ["Elegís talle y color", "No hace falta crear una cuenta."],
  ["Nos mandás el pedido", "El carrito arma el mensaje de WhatsApp por vos."],
  ["Coordinamos el pago y la entrega", "Te respondemos con todos los datos."],
];

export default async function Inicio() {
  const { productos, categorias } = await leerTienda();
  const destacados = productos.filter((p) => p.destacado);
  // Si todavía no se destacó nada, se muestran los más nuevos.
  const lista = (destacados.length ? destacados : productos).slice(0, 8);

  return (
    <>
      <section className="relative flex min-h-141 flex-col justify-between overflow-hidden rounded-br-[160px] bg-celeste px-4 py-8 lg:px-24 lg:py-14">
        <h1 className="relative z-10 max-w-lg text-[44px] leading-none font-bold tracking-[-0.02em] lg:text-7xl">Ropa cómoda para salir como estás</h1>
        {/* Dibujo provisorio, hasta tener la foto del banner. */}
        <svg aria-hidden viewBox="0 0 200 220" className="absolute top-40 left-1/2 w-72 -translate-x-[38%] md:top-16 md:left-auto md:right-24 md:w-96 md:translate-x-0">
          <path d="M72 30 Q100 46 128 30 L158 44 Q172 52 176 80 L188 182 L162 186 L146 104 L146 194 L54 194 L54 104 L38 186 L12 182 L24 80 Q28 52 42 44 Z" fill="#F8CF2C" />
          <g stroke="#1B2A41" strokeOpacity="0.35" strokeWidth="2" fill="none" strokeLinecap="round">
            <path d="M65 33 Q100 64 135 33M54 180 H146M14 168 L40 173M186 168 L160 173M54 104 L52 82M146 104 L148 82" />
          </g>
        </svg>
        <Link href="/ropa" className={`${estilos.principal} relative z-10 self-start`}>Ver toda la ropa</Link>
      </section>

      {categorias.length > 1 && (
        <section className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pt-10 lg:px-24">
          <h2 className="text-[28px] leading-8 font-bold tracking-tight">Buscá por prenda</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-3 md:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]">
            {categorias.map((c) => (
              <li key={c.id}>
                <Link href={`/ropa/${c.slug}`} className="flex flex-col gap-2 text-center text-sm hover:underline">
                  <span className="overflow-hidden rounded-lg"><Foto medio={productos.find((p) => p.categoria?.id === c.id && p.medios.length)?.medios[0]} alt="" ancho={160} sizes="160px" /></span>
                  <span className="break-words">{c.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-12 lg:px-24">
        <h2 className="text-[28px] leading-8 font-bold tracking-tight">{destacados.length ? "Lo más elegido" : "Lo nuevo"}</h2>
        {lista.length ? (
          <>
            <ul className={GRILLA}>{lista.map((p) => <li key={p.id}><Tarjeta p={paraTarjeta(p)} /></li>)}</ul>
            <Link href="/ropa" className={`${estilos.secundario} mt-3 md:self-center`}>Ver toda la ropa</Link>
          </>
        ) : <p>Estamos cargando las prendas. Volvé en unos días.</p>}
      </section>

      <section className="bg-benteveo px-4 py-10 lg:px-24 lg:py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 md:items-start">
          <h2 className="text-[28px] leading-8 font-bold tracking-tight">¿Comprás para revender?</h2>
          <p className="max-w-prose">Cada producto dice desde cuántas prendas vale el precio por mayor. Podés mezclar talles y colores, y el carrito lo aplica solo.</p>
          <Link href="/ropa" className={estilos.principal}>Ver precios por mayor</Link>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-12 lg:px-24">
        <h2 className="text-[28px] leading-8 font-bold tracking-tight">Cómo comprar</h2>
        <ol className="grid gap-5 md:grid-cols-3">
          {PASOS.map(([titulo, detalle], i) => (
            <li key={titulo} className="flex gap-4">
              <span aria-hidden className="w-6 text-[28px] leading-8 font-bold">{i + 1}</span>
              <div><h3 className="text-[19px] leading-6 font-semibold">{titulo}</h3><p className="text-tinta-suave">{detalle}</p></div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
