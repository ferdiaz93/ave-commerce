"use client";

import { useSyncExternalStore } from "react";
import { CANTIDAD_MAXIMA, leerRenglones, mismoRenglon, type Renglon } from "./carrito";

const CLAVE = "carrito";
const VACIO: Renglon[] = [];
const oyentes = new Set<() => void>();
let textoLeido: string | null = null;
let renglones = VACIO;
// Si el navegador no deja guardar (modo privado), el carrito dura lo que dure la visita.
let memoria: string | null = null;

function leer() {
  let texto = memoria;
  try {
    texto = localStorage.getItem(CLAVE) ?? memoria;
  } catch {}
  if (texto !== textoLeido) {
    textoLeido = texto;
    renglones = leerRenglones(texto);
  }
  return renglones;
}

function guardar(nuevos: Renglon[]) {
  memoria = JSON.stringify(nuevos);
  try {
    localStorage.setItem(CLAVE, memoria);
  } catch {}
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  // Mantiene iguales dos pestañas abiertas.
  window.addEventListener("storage", f);
  return () => {
    oyentes.delete(f);
    window.removeEventListener("storage", f);
  };
}

export const useRenglones = () => useSyncExternalStore(suscribir, leer, () => VACIO);

export function agregarAlCarrito(r: Omit<Renglon, "cantidad">) {
  const actuales = leer();
  const existe = actuales.find((x) => mismoRenglon(x, r));
  if (existe) return cambiarCantidad(r, existe.cantidad + 1);
  guardar([...actuales, { productoId: r.productoId, color: r.color, talle: r.talle, cantidad: 1 }]);
}

export function cambiarCantidad(r: Omit<Renglon, "cantidad">, cantidad: number) {
  guardar(
    leer()
      .map((x) => (mismoRenglon(x, r) ? { ...x, cantidad: Math.min(CANTIDAD_MAXIMA, cantidad) } : x))
      .filter((x) => x.cantidad > 0),
  );
}

export const vaciarCarrito = () => guardar([]);
