import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EntregaPedida } from "../src/lib/envio";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f }));

const BUZO = "10000000-0000-4000-8000-000000000001", REMERA = "10000000-0000-4000-8000-000000000002";
const renglon = (productoId: string, cantidad = 1) => ({ productoId, color: "Azul", talle: "M", cantidad });
const bolsa = { nombre: "Bolsa", largo: 30, ancho: 20, alto: 5, hasta: 1000 };
const tarifa = (deliveredType: string, price: number | string, mas = {}) => ({ deliveredType, price, productType: "CP", deliveryTimeMin: "2", deliveryTimeMax: "5", ...mas });
/** Hora argentina, como la manda Correo. */
const vence = (ms: number) => new Date(Date.now() + ms - 3 * 3_600_000).toISOString().slice(0, 19).replace("T", " ");

let productos: unknown[], ajustes: unknown, tarifas: () => Response, vencimiento: string;
let pedidos: { ruta: string; init: RequestInit }[];
const veces = (ruta: string) => pedidos.filter((p) => p.ruta.startsWith(ruta)).length;

beforeEach(() => {
  vi.resetModules(); // Cada prueba arranca sin permiso guardado.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  for (const [k, v] of Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: "https://base.test", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publica", SUPABASE_SECRET_KEY: "secreta",
    ENVIOS_HABILITADOS: "true", MICORREO_API: "https://correo.test", MICORREO_USUARIO: "ave", MICORREO_CLAVE: "ñandú", MICORREO_CLIENTE: "0000000001",
  })) vi.stubEnv(k, v);
  productos = [{ id: BUZO, peso_gramos: 400, categorias: { peso_gramos: 900 } }, { id: REMERA, peso_gramos: null, categorias: { peso_gramos: 200 } }];
  ajustes = { envio_origen: "1425", paquetes: [{ ...bolsa, nombre: "Caja", largo: 40, hasta: 5000 }, bolsa] };
  tarifas = () => Response.json({ rates: [tarifa("D", 10841.2), tarifa("S", 7143)] });
  vencimiento = vence(2 * 3_600_000);
  pedidos = [];
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (url, init) => {
    const u = new URL(String(url)), ruta = u.hostname === "correo.test" ? u.pathname + u.search : `base${u.pathname}`;
    pedidos.push({ ruta, init: init ?? {} });
    if (ruta.endsWith("/productos")) return Response.json(productos);
    if (ruta.endsWith("/configuracion")) return Response.json([ajustes]);
    if (ruta === "/token") return Response.json({ token: `t${veces("/token")}`, expires: vencimiento });
    return tarifas();
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const cotizar = async (r = [renglon(BUZO), renglon(REMERA, 2)]) => (await import("../src/lib/cotizacion")).cotizarEnvio(r, "4400");

describe("cotización del carrito", () => {
  it("manda el peso, el paquete y los códigos postales, y redondea para arriba", async () => {
    expect(await cotizar()).toEqual([
      { entrega: "domicilio", precio: 10842, dias: { desde: 2, hasta: 5 } }, { entrega: "sucursal", precio: 7143, dias: { desde: 2, hasta: 5 } },
    ]);
    const token = pedidos.find((p) => p.ruta === "/token")!, rates = pedidos.find((p) => p.ruta === "/rates")!;
    expect(new Headers(token.init.headers).get("authorization")).toBe(`Basic ${Buffer.from("ave:ñandú").toString("base64")}`);
    expect(new Headers(rates.init.headers).get("authorization")).toBe("Bearer t1");
    expect(JSON.parse(String(rates.init.body))).toEqual({
      customerId: "0000000001", postalCodeOrigin: "1425", postalCodeDestination: "4400", dimensions: { weight: 800, height: 5, width: 20, length: 30 },
    });
  });
  it("elige lo más barato e ignora precios que no sirven", async () => {
    tarifas = () => Response.json({ rates: [tarifa("D", 15000), tarifa("D", "10841.00", { deliveryTimeMax: null }), tarifa("D", 0), tarifa("S", "gratis"), tarifa("X", 1)] });
    expect(await cotizar()).toEqual([{ entrega: "domicilio", precio: 10841, dias: null }]);
  });
  it.each<[string, () => void]>([
    ["falta un peso", () => { productos = [{ id: BUZO, peso_gramos: 400, categorias: null }, { id: REMERA, peso_gramos: null, categorias: null }]; }],
    ["una prenda ya no existe", () => { productos = productos.slice(0, 1); }],
    ["falta el origen", () => { ajustes = { envio_origen: null, paquetes: [bolsa] }; }],
    ["no entra en ningún paquete", () => { ajustes = { envio_origen: "1425", paquetes: [{ ...bolsa, hasta: 799 }] }; }],
    ["los envíos están apagados", () => { vi.stubEnv("ENVIOS_HABILITADOS", ""); }],
    ["el interruptor tiene otro valor", () => { vi.stubEnv("ENVIOS_HABILITADOS", "false"); }],
    ["no hay credenciales", () => { vi.stubEnv("MICORREO_CLAVE", ""); }],
  ])("se coordina, sin llamar a Correo, si %s", async (_, preparar) => {
    preparar();
    expect(await cotizar()).toEqual([]);
    expect(veces("/")).toBe(0);
  });
  it("se coordina si la prenda trae un id inventado, sin consultar nada", async () => {
    expect(await cotizar([renglon("x),visible.eq.false")])).toEqual([]);
    expect(pedidos).toHaveLength(0);
  });
  it.each<[string, () => Response]>([
    ["da error", () => Response.json({ code: "402", message: "Cliente FAP no identificado" }, { status: 402 })],
    ["está saturado", () => new Response("", { status: 429 })], ["contesta otra cosa", () => new Response("<html>")],
    ["no trae precios", () => Response.json({})], ["no contesta", () => { throw new DOMException("", "TimeoutError"); }],
  ])("se coordina si Correo %s", async (_, r) => {
    tarifas = r;
    expect(await cotizar()).toEqual([]);
  });
});

describe("envío al confirmar la compra", () => {
  const destino = { calle: "Belgrano", numero: "10", ciudad: "Salta", provincia: "A", codigoPostal: "4400" };
  const agencia = { code: "A1", name: "Salta Centro", status: "ACTIVE", location: { address: { streetName: "Deán Funes", streetNumber: "140", locality: "Salta", postalCode: "A4400ABC" } } };
  const confirmar = async (p: EntregaPedida) => (await import("../src/lib/cotizacion")).confirmarEnvio(p, [renglon(BUZO)]);
  const precios = () => Response.json({ rates: [tarifa("D", 10841), tarifa("S", 7143)] });
  beforeEach(() => { tarifas = () => pedidos.at(-1)!.ruta.startsWith("/agencies") ? Response.json([agencia]) : precios(); });

  it("cobra el precio de Correo si es el que vio el cliente", async () => {
    expect(await confirmar({ entrega: "domicilio", envio: 10841, destino })).toEqual({ entrega: "domicilio", envio: 10841, destino });
  });
  it("si el precio es otro, avisa y no confirma", async () => {
    expect(await confirmar({ entrega: "domicilio", envio: 1, destino })).toMatchObject({ error: expect.stringContaining("$10.841"), opciones: [{ precio: 10841 }, { precio: 7143 }] });
  });
  it("la dirección de la sucursal sale de Correo, y se cotiza a su código postal", async () => {
    expect(await confirmar({ entrega: "sucursal", envio: 7143, provincia: "A", sucursal: "A1" })).toEqual({
      entrega: "sucursal", envio: 7143,
      destino: { calle: "Deán Funes", numero: "140", ciudad: "Salta", provincia: "A", codigoPostal: "4400", sucursal: { codigo: "A1", nombre: "Salta Centro" } },
    });
    expect(JSON.parse(String(pedidos.at(-1)!.init.body))).toMatchObject({ postalCodeDestination: "4400" });
  });
  it("no confirma una sucursal que no existe ni un envío sin cotizar", async () => {
    expect(await confirmar({ entrega: "sucursal", envio: 7143, provincia: "A", sucursal: "Z9" })).toHaveProperty("error");
    tarifas = () => new Response("", { status: 503 });
    expect(await confirmar({ entrega: "domicilio", envio: 10841, destino })).toMatchObject({ error: expect.any(String), opciones: [] });
  });
  it("si se apagan los envíos con una compra a medio hacer, no la cobra y ofrece coordinar", async () => {
    vi.stubEnv("ENVIOS_HABILITADOS", "");
    expect(await confirmar({ entrega: "domicilio", envio: 10841, destino })).toMatchObject({ error: expect.stringContaining("WhatsApp"), opciones: [] });
    expect(await confirmar({ entrega: "sucursal", envio: 7143, provincia: "A", sucursal: "A1" })).toMatchObject({ opciones: [] });
    expect(await (await import("../src/lib/cotizacion")).ofreceEnvios()).toBe(false);
    expect(pedidos).toHaveLength(0);
  });
  it("coordinar no consulta nada ni cobra", async () => {
    expect(await confirmar({ entrega: "coordinar" })).toEqual({ entrega: "coordinar", destino: null, envio: 0 });
    expect(pedidos).toHaveLength(0);
  });
});

describe("permiso de MiCorreo", () => {
  it("se reutiliza mientras no venza", async () => {
    await cotizar(); await cotizar();
    expect([veces("/token"), veces("/rates")]).toEqual([1, 2]);
  });
  it.each([["por vencer", () => vence(30_000)], ["con un formato raro", () => "pronto"]])("se pide de nuevo si está %s", async (_, v) => {
    vencimiento = v();
    await cotizar(); await cotizar();
    expect(veces("/token")).toBe(2);
  });
  it("si Correo lo rechaza se renueva una sola vez", async () => {
    tarifas = () => veces("/rates") === 1 ? new Response("", { status: 401 }) : Response.json({ rates: [tarifa("D", 100)] });
    expect(await cotizar()).toHaveLength(1);
    expect(veces("/token")).toBe(2);
    tarifas = () => new Response("", { status: 401 });
    pedidos = [];
    expect(await cotizar()).toEqual([]);
    expect(veces("/rates")).toBe(2);
  });
});

it("deja las sucursales activas donde se puede retirar, por localidad", async () => {
  const agencia = (code: string, locality: string, mas = {}) => ({
    code, name: `Suc ${code}`, status: "ACTIVE", services: { pickupAvailability: true },
    location: { address: { streetName: "Belgrano", streetNumber: "10", locality, city: "x", postalCode: "B1842ZAB" } }, ...mas,
  });
  tarifas = () => Response.json([agencia("B2", "Monte Grande"), agencia("B1", "Ávellaneda"), agencia("B3", "z", { status: "INACTIVE" }), agencia("B4", "z", { services: { pickupAvailability: false } })]);
  const lista = await (await import("../src/lib/micorreo")).traerSucursales("B");
  expect(lista.map((s) => s.codigo)).toEqual(["B1", "B2"]);
  expect(lista[1]).toEqual({ codigo: "B2", nombre: "Suc B2", calle: "Belgrano", numero: "10", ciudad: "Monte Grande", codigoPostal: "1842" });
});
