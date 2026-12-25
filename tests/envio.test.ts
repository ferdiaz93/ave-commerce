import { describe, expect, it } from "vitest";
import { elegirPaquete, leerEntero, lineasDestino, pesoTotal, PROVINCIAS, revisarEnvios, type AjustesEnvio, type Paquete } from "../src/lib/envio";

const chica: Paquete = { nombre: "Bolsa chica", largo: 30, ancho: 20, alto: 5, hasta: 500 };
const caja: Paquete = { nombre: "Caja", largo: 40, ancho: 30, alto: 20, hasta: 5000 };
const BIEN: AjustesEnvio = { origen: " 1425 ", pesos: [{ id: "a", peso: 350 }, { id: "b", peso: null }], paquetes: [caja, { ...chica, nombre: " Bolsa chica " }] };

describe("ajustes de envío", () => {
  it("limpia los datos y ordena los paquetes por tamaño", () => {
    expect(revisarEnvios(BIEN)).toEqual({ ajustes: { origen: "1425", pesos: BIEN.pesos, paquetes: [chica, caja] } });
    expect(revisarEnvios({ origen: "", pesos: [], paquetes: [] })).toHaveProperty("ajustes");
  });
  it.each<[string, Partial<AjustesEnvio>]>([
    ["código postal corto", { origen: "142" }], ["código postal con letras", { origen: "C1425" }],
    ["peso en cero", { pesos: [{ id: "a", peso: 0 }] }], ["peso con decimales", { pesos: [{ id: "a", peso: 0.35 }] }],
    ["paquete sin nombre", { paquetes: [{ ...chica, nombre: " " }] }], ["lado en cero", { paquetes: [{ ...chica, alto: 0 }] }],
    ["lado de más de 200", { paquetes: [{ ...chica, largo: 201 }] }], ["lados que suman más de 300", { paquetes: [{ ...chica, largo: 150, ancho: 100, alto: 51 }] }],
    ["más de 50 kg", { paquetes: [{ ...chica, hasta: 50001 }] }], ["dos paquetes para el mismo peso", { paquetes: [chica, { ...caja, hasta: 500 }] }],
    ["demasiados paquetes", { paquetes: Array.from({ length: 6 }, (_, i) => ({ ...chica, hasta: 100 + i })) }],
  ])("rechaza %s", (_, mal) => expect(revisarEnvios({ ...BIEN, ...mal })).toHaveProperty("error"));
});

it.each([["350", 350], ["1.200", 1200], [" 50.000 ", 50000], ["0", null], ["", null], ["0,35", null], ["1.2", null], ["-5", null], ["350 g", null]])(
  "lee %j como %j", (t, v) => expect(leerEntero(t)).toBe(v));

describe("peso y paquete del pedido", () => {
  it("suma todas las prendas, y si falta un peso no inventa", () => {
    expect(pesoTotal([{ peso: 350, cantidad: 2 }, { peso: 500, cantidad: 1 }])).toBe(1200);
    expect(pesoTotal([{ peso: 350, cantidad: 2 }, { peso: null, cantidad: 1 }])).toBeNull();
  });
  it("elige el más chico donde entra", () => {
    expect(elegirPaquete(500, [caja, chica])).toBe(chica);
    expect(elegirPaquete(501, [caja, chica])).toBe(caja);
    expect(elegirPaquete(5001, [caja, chica])).toBeNull();
    expect(elegirPaquete(1, [])).toBeNull();
  });
});

it("escribe la dirección, con la sucursal si corresponde", () => {
  const d = { calle: "Belgrano", numero: "10", ciudad: "Salta", provincia: "A", codigoPostal: "4400" };
  expect(lineasDestino(null)).toEqual([]);
  expect(lineasDestino(d)).toEqual(["Belgrano 10", "4400 Salta, Salta"]);
  expect(lineasDestino({ ...d, sucursal: { codigo: "A0001", nombre: "Salta Centro" } })[0]).toBe("Sucursal Salta Centro");
  expect(Object.keys(PROVINCIAS)).toHaveLength(24);
});
