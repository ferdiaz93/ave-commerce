import { describe, expect, it } from "vitest";
import { miniatura } from "../src/lib/medios";
import { leerPrecio, leerPrecios, mostrarPrecio, precioPrincipal, revisarPrecios } from "../src/lib/precios";
import { claveVariante, crearSlug, datosParaGuardar, revisarProducto, type DatosProducto } from "../src/lib/producto";

const BASE: DatosProducto = {
  nombre: "Buzo Zorzal", descripcion: "", categoriaId: "00000000-0000-0000-0000-000000000001",
  minorista: 38900, mayorista: 27200, oferta: null, minimoMayorista: 6, peso: null, visible: true, destacado: false, talles: ["S", "M"],
  colores: [{ nombre: "Amarillo", hex: "#F8CF2C" }], noHay: [claveVariante("Amarillo", "M")], medios: [],
};

describe("precios", () => {
  it.each([["38900", 38900], ["38.900", 38900], ["$ 1.238.900", 1238900], ["38.900,00", 38900]])("lee %s", (t, v) => {
    expect(leerPrecio(t)).toBe(v);
  });
  it.each(["", "0", "-5", "38.9", "38,50", "abc", "3890.0", "1e5"])("rechaza %s", (t) => {
    expect(leerPrecio(t)).toBeNull();
  });
  it("muestra con punto de miles", () => expect(mostrarPrecio(38900)).toBe("$38.900"));
  it("detecta precios incoherentes", () => {
    expect(revisarPrecios({ minorista: 100, mayorista: 101, oferta: null })).toMatch(/por mayor/);
    expect(revisarPrecios({ minorista: 100, mayorista: 90, oferta: 100 })).toMatch(/oferta/);
    expect(revisarPrecios({ minorista: 100, mayorista: 90, oferta: 95 })).toBeNull();
  });
  it("permite vender de una sola forma, pero no sin precio", () => {
    expect(revisarPrecios({ minorista: 100, mayorista: null, oferta: 90 })).toBeNull();
    expect(revisarPrecios({ minorista: null, mayorista: 100, oferta: null })).toBeNull();
    expect(revisarPrecios({ minorista: null, mayorista: null, oferta: null })).toMatch(/al menos un precio/);
    expect(revisarPrecios({ minorista: null, mayorista: 100, oferta: 90 })).toMatch(/oferta/);
    expect(revisarPrecios({ minorista: 0, mayorista: 100, oferta: null })).toMatch(/por menor/);
    expect(revisarPrecios({ minorista: undefined, mayorista: 100, oferta: null } as never)).toMatch(/por menor/);
    expect(precioPrincipal({ minorista: null, mayorista: 100, oferta: null })).toBe(100);
  });
  it("distingue un campo vacío de uno mal escrito", () => {
    expect(leerPrecios({ minorista: "38.900", mayorista: " ", oferta: "" })).toEqual({ minorista: 38900, mayorista: null, oferta: null });
    expect(leerPrecios({ minorista: "", mayorista: "abc", oferta: "" })).toEqual({ error: expect.stringMatching(/por mayor/) });
  });
});

describe("producto", () => {
  it("arma direcciones sin acentos", () => {
    expect(crearSlug("  Pantalón Ñandú 2 ")).toBe("pantalon-nandu-2");
    expect(crearSlug("¡¡!!")).toBe("producto");
  });
  it("acepta uno completo y explica lo que falta", () => {
    expect(revisarProducto(BASE)).toBeNull();
    expect(revisarProducto({ ...BASE, nombre: " " })).toMatch(/nombre/);
    expect(revisarProducto({ ...BASE, categoriaId: "" })).toMatch(/categoría/);
    expect(revisarProducto({ ...BASE, talles: ["M", "m"] })).toMatch(/repetido/);
    expect(revisarProducto({ ...BASE, colores: [] })).toMatch(/color/);
    expect(revisarProducto({ ...BASE, minorista: 1.5 })).toMatch(/por menor/);
    expect(revisarProducto({ ...BASE, minimoMayorista: 1 })).toMatch(/cuántas prendas/);
  });
  it("genera una variante por combinación", () => {
    expect(datosParaGuardar(BASE).variantes.map((v) => [v.talle, v.disponible])).toEqual([["S", true], ["M", false]]);
  });
});

describe("miniaturas", () => {
  it("pide una imagen también para los videos", () => {
    expect(miniatura({ cloudinary_id: "productos/a", tipo: "video" }, 112, 136)).toMatch(/\/video\/upload\/so_0,.*,f_jpg\/productos\/a\.jpg$/);
    expect(miniatura({ cloudinary_id: "productos/a", tipo: "foto" }, 112, 136)).toMatch(/\/image\/upload\/.*,f_auto\/productos\/a$/);
  });
});
