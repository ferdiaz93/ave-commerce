import { describe, expect, it } from "vitest";
import { calcularCarrito, leerRenglones, precioUnitario, type ProductoCarrito } from "../src/lib/carrito";
import { claveVariante, ordenarTalles } from "../src/lib/producto";

const BUZO: ProductoCarrito = {
  id: "buzo", slug: "buzo", nombre: "Buzo", foto: null, minorista: 1000, mayorista: 700, oferta: null, minimoMayorista: 6,
  hay: [claveVariante("Rojo", "S"), claveVariante("Azul", "M")],
};
const REMERA: ProductoCarrito = { ...BUZO, id: "remera", nombre: "Remera", minorista: 500, mayorista: 400, oferta: 450, minimoMayorista: 3 };
const r = (productoId: string, color: string, talle: string, cantidad: number) => ({ productoId, color, talle, cantidad });

describe("carrito", () => {
  it("cobra por menor antes del mínimo y avisa cuántas faltan", () => {
    const c = calcularCarrito([r("buzo", "Rojo", "S", 4)], [BUZO]);
    expect(c.total).toBe(4000);
    expect(c.productos[0]).toMatchObject({ esPorMayor: false, faltan: 2, porMayor: 700 });
  });
  it("suma talles y colores del mismo producto para llegar al mínimo", () => {
    const c = calcularCarrito([r("buzo", "Rojo", "S", 4), r("buzo", "Azul", "M", 2)], [BUZO]);
    expect(c.total).toBe(4200);
    expect(c.productos[0]).toMatchObject({ esPorMayor: true, faltan: null });
  });
  it("no mezcla productos distintos: cada uno tiene su mínimo", () => {
    const c = calcularCarrito([r("buzo", "Rojo", "S", 5), r("remera", "Rojo", "S", 3)], [BUZO, REMERA]);
    expect(c.total).toBe(5 * 1000 + 3 * 400);
    expect(c.cantidad).toBe(8);
  });
  it("usa la oferta por menor, y nunca cobra más por llevar más", () => {
    expect(precioUnitario(REMERA, 1)).toBe(450);
    expect(precioUnitario({ ...REMERA, oferta: 300 }, 10)).toBe(300);
    expect(calcularCarrito([r("remera", "Rojo", "S", 1)], [{ ...REMERA, oferta: 300 }]).productos[0].faltan).toBeNull();
  });
  it("sin precio por mayor cobra siempre por menor", () => {
    const c = calcularCarrito([r("buzo", "Rojo", "S", 20)], [{ ...BUZO, mayorista: null }]);
    expect(c).toMatchObject({ total: 20000, faltaMinimo: false });
    expect(c.productos[0]).toMatchObject({ esPorMayor: false, faltan: null, faltanParaMinimo: null });
  });
  it("lo que solo se vende por mayor no se puede comprar sin llegar al mínimo", () => {
    const solo = { ...BUZO, minorista: null };
    const pocas = calcularCarrito([r("buzo", "Rojo", "S", 4), r("remera", "Rojo", "S", 1)], [solo, REMERA]);
    expect(pocas.faltaMinimo).toBe(true);
    expect(pocas.productos[0]).toMatchObject({ unitario: 700, esPorMayor: true, faltan: null, faltanParaMinimo: 2 });
    const justas = calcularCarrito([r("buzo", "Rojo", "S", 4), r("buzo", "Azul", "M", 2)], [solo]);
    expect(justas).toMatchObject({ total: 4200, faltaMinimo: false });
  });
  it("separa lo que ya no hay y no lo cobra", () => {
    const c = calcularCarrito([r("buzo", "Rojo", "M", 1), r("borrado", "Rojo", "S", 1)], [BUZO]);
    expect(c.total).toBe(0);
    expect(c.noDisponibles.map((x) => x.nombre)).toEqual(["Buzo", null]);
  });
  it("ignora datos rotos del navegador", () => {
    expect(leerRenglones("{mal")).toEqual([]);
    expect(leerRenglones('[{"productoId":"a","color":"b","talle":"c","cantidad":-1}, null]')).toEqual([]);
  });
});

it("ordena los talles como en una etiqueta", () => {
  expect(ordenarTalles(["XL", "40", "S", "Único", "38", "M"])).toEqual(["S", "M", "XL", "38", "40", "Único"]);
});
