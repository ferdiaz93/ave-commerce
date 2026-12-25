import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { armarEmails } from "../src/lib/emails";
import { crearOrden, estadoDePago, firmaValida, montoDevuelto, pagoCompleto, sePuedePagar, type Orden } from "../src/lib/mercado-pago";
import { revisarAjustes } from "../src/lib/ajustes";
import { elegirTransferencia } from "../src/lib/configuracion";
import { revisarEntrega, type Destino } from "../src/lib/envio";
import { celularWhatsapp, destino, revisarPedido, type EstadoPedido, type Paso } from "../src/lib/pedido";

vi.mock("server-only", () => ({}));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const ID = "10000000-0000-4000-8000-000000000001";

describe("datos del checkout", () => {
  const bien = {
    id: ID, nombre: "  Ana   Paz ", celular: "+54 9 11 5555-0134", email: "ana@ejemplo.com.ar", medio: "transferencia", total: 100,
    renglones: [{ productoId: "p", color: "Azul", talle: "M", cantidad: 2 }],
  };
  it("acepta un pedido completo y limpia los espacios", () => {
    expect(revisarPedido(bien)).toMatchObject({ pedido: { nombre: "Ana Paz", medio: "transferencia" } });
  });
  it.each([
    ["nombre", " "], ["nombre", "a".repeat(101)], ["celular", "5555"], ["celular", "no tengo 1155550134"],
    ["email", "ana@ejemplo"], ["email", "ana@ejemplo.com, otra@ejemplo.com"], ["medio", "efectivo"],
    ["renglones", []], ["renglones", [{ productoId: "p", color: "Azul", talle: "M", cantidad: -1 }]],
    ["renglones", Array.from({ length: 101 }, (_, i) => ({ productoId: `p${i}`, color: "Azul", talle: "M", cantidad: 1 }))],
    ["id", "1"], ["total", "100"],
  ])("rechaza %s inválido", (campo, valor) => {
    expect(revisarPedido({ ...bien, [campo]: valor })).toHaveProperty("error");
  });
  it.each([null, "hola", [], 3])("rechaza %j", (x) => expect(revisarPedido(x)).toHaveProperty("error"));
});

describe("entrega elegida", () => {
  const direccion = { calle: " San  Martín ", numero: "450", piso: "", ciudad: "Rosario", provincia: "S", codigoPostal: "2000", sucursal: "S0001" };
  it("acepta coordinar, domicilio y sucursal", () => {
    expect(revisarEntrega({})).toEqual({ entrega: "coordinar" });
    expect(revisarEntrega({ entrega: "coordinar", envio: 500, direccion })).toEqual({ entrega: "coordinar" });
    expect(revisarEntrega({ entrega: "domicilio", envio: 500, direccion })).toEqual({
      entrega: "domicilio", envio: 500, destino: { calle: "San Martín", numero: "450", ciudad: "Rosario", provincia: "S", codigoPostal: "2000" },
    });
    expect(revisarEntrega({ entrega: "sucursal", envio: 500, direccion })).toEqual({ entrega: "sucursal", envio: 500, provincia: "S", sucursal: "S0001" });
  });
  it.each<[string, object]>([
    ["retiro, que todavía no se ofrece", { entrega: "retiro" }], ["una entrega inventada", { entrega: "paloma" }], ["ninguna elegida", { entrega: null }],
    ["envío gratis", { envio: 0 }], ["envío sin precio", { envio: undefined }], ["sin dirección", { direccion: null }],
    ["provincia inventada", { direccion: { ...direccion, provincia: "toString" } }], ["sin calle", { direccion: { ...direccion, calle: " " } }],
    ["sin número", { direccion: { ...direccion, numero: 450 } }], ["sin ciudad", { direccion: { ...direccion, ciudad: "" } }],
    ["código postal corto", { direccion: { ...direccion, codigoPostal: "200" } }], ["sin sucursal", { entrega: "sucursal", direccion: { ...direccion, sucursal: "" } }],
  ])("rechaza %s", (_, mal) => expect(revisarEntrega({ entrega: "domicilio", envio: 500, direccion, ...mal })).toHaveProperty("error"));
});

describe("firma de Mercado Pago", () => {
  const firmar = (id: string) => `ts=1742505638683,v1=${createHmac("sha256", "secreto").update(`id:${id};request-id:abc;ts:1742505638683;`).digest("hex")}`;
  const aviso = { pedidoId: "abc", dataId: "ORD01ABC" };
  it("acepta la firma correcta, con el id como llega o en minúsculas", () => {
    expect(firmaValida({ ...aviso, firma: firmar("ORD01ABC") }, "secreto")).toBe(true);
    expect(firmaValida({ ...aviso, firma: firmar("ord01abc") }, "secreto")).toBe(true);
  });
  it("rechaza lo demás", () => {
    expect(firmaValida({ ...aviso, firma: firmar("ORD01ABC") }, "otro")).toBe(false);
    expect(firmaValida({ ...aviso, dataId: "ORD02", firma: firmar("ORD01ABC") }, "secreto")).toBe(false);
    for (const firma of [null, "", "ts=1", "v1=abc", "ts=1,v1="]) expect(firmaValida({ ...aviso, firma }, "secreto")).toBe(false);
  });
});

describe("pago acreditado", () => {
  const orden: Orden = {
    id: "ORD1", status: "processed", status_detail: "accredited", external_reference: ID,
    total_amount: "18900.00", total_paid_amount: "18900.00", currency: "ARS",
  };
  it("solo cuenta si es por el total, en pesos y está acreditado", () => {
    expect(pagoCompleto(orden, 18900)).toBe(true);
    expect(pagoCompleto(orden, 18901)).toBe(false);
    expect(pagoCompleto({ ...orden, total_paid_amount: "100.00" }, 18900)).toBe(false);
    expect(pagoCompleto({ ...orden, total_paid_amount: undefined }, 18900)).toBe(false);
    expect(pagoCompleto({ ...orden, currency: "USD" }, 18900)).toBe(false);
    expect(pagoCompleto({ ...orden, status: "created" }, 18900)).toBe(false);
    expect(pagoCompleto({ ...orden, status_detail: "partially_refunded" }, 18900)).toBe(false);
  });
  it.each([["created", "pendiente"], ["action_required", "pendiente"], ["processing", "en_proceso"], ["failed", "rechazado"], ["canceled", "rechazado"]])(
    "%s se muestra como %s", (status, esperado) => expect(estadoDePago({ ...orden, status })).toBe(esperado));
  it("un rechazo que admite otro intento se muestra como rechazado y conserva el link", () => {
    const rechazada = { ...orden, status: "action_required", status_detail: "waiting_retry" };
    expect(estadoDePago(rechazada)).toBe("rechazado");
    expect(sePuedePagar(rechazada)).toBe(true);
    expect(sePuedePagar({ ...orden, status: "canceled" })).toBe(false);
  });
});

it("los renglones que ve Mercado Pago suman el total, con el envío incluido", async () => {
  const mandar = vi.fn<typeof fetch>(async () => Response.json({ id: "ORD1", checkout_url: "https://ejemplo.com" }));
  vi.stubGlobal("fetch", mandar);
  const item = { producto_nombre: "Buzo", talle: "M", color: "Azul", precio_unitario: 1000, cantidad: 2, lista_precios: "minorista" as const };
  for (const envio of [0, 500]) {
    await crearOrden({ id: ID, numero: 1, total: 2000 + envio, envio, cliente_email: "a@ejemplo.com", items: [item] });
    const cuerpo = JSON.parse(mandar.mock.lastCall![1]!.body as string) as { total_amount: string; items: { quantity: number; unit_price: string }[] };
    expect(cuerpo.items).toHaveLength(envio ? 2 : 1);
    expect(cuerpo.items.reduce((t, i) => t + i.quantity * Number(i.unit_price), 0)).toBe(Number(cuerpo.total_amount));
  }
});

describe("emails", () => {
  const pedido = {
    id: ID, numero: 1001, medio_pago: "transferencia" as const, total: 163200,
    cliente_nombre: "Ana", cliente_celular: "1155550134", cliente_email: "ana@ejemplo.com",
    entrega: "coordinar" as const, destino: null, envio: 0,
    items: [{ producto_nombre: "Buzo", talle: "M", color: "Azul", precio_unitario: 27200, cantidad: 6, lista_precios: "mayorista" as const }],
  };
  it("sin dominio propio solo le avisa a la tienda", () => {
    vi.stubEnv("AVISOS_EMAIL", "tienda@ejemplo.com");
    vi.stubEnv("EMAIL_REMITENTE", "");
    const { tienda, cliente } = armarEmails(pedido, null);
    expect([tienda.para, cliente]).toEqual(["tienda@ejemplo.com", null]);
    expect(tienda.lineas).toContain("6 x Buzo, azul, talle M: $163.200 (por mayor)");
  });
  it("con dominio propio también le escribe al cliente", () => {
    vi.stubEnv("EMAIL_REMITENTE", "ave <pedidos@ejemplo.com>");
    const { cliente } = armarEmails(pedido, { alias: "ave.ropa", titular: null });
    expect(cliente?.para).toBe("ana@ejemplo.com");
    expect(cliente?.lineas.join(" ")).toContain("alias ave.ropa");
    expect(cliente?.lineas.join(" ")).not.toContain("Entrega:");
  });
  it("si hay envío, muestra el costo y la dirección", () => {
    const destino: Destino = { calle: "San Martín", numero: "450", piso: "2 B", ciudad: "Rosario", provincia: "S", codigoPostal: "2000" };
    const { tienda } = armarEmails({ ...pedido, entrega: "domicilio", destino, envio: 10841, total: 174041 }, null);
    expect(tienda.lineas).toEqual(expect.arrayContaining([
      "Envío: $10.841", "Total: $174.041", "Entrega: Envío a domicilio, San Martín 450, 2 B, 2000 Rosario, Santa Fe",
    ]));
  });
});

describe("devoluciones", () => {
  const orden: Orden = { id: "ORD1", status: "processed", status_detail: "accredited", external_reference: ID, total_amount: "18000.00" };
  const parcial = (refunds: { amount: string; status: string }[]) => ({ ...orden, status_detail: "partially_refunded", transactions: { refunds } });
  it("distingue total, parcial y sin devolución", () => {
    expect(montoDevuelto(orden, 18000)).toBe(0);
    expect(montoDevuelto({ ...orden, status: "refunded", status_detail: "refunded" }, 18000)).toBe(18000);
    expect(montoDevuelto({ ...orden, status: "charged_back", status_detail: "settled" }, 18000)).toBe(18000);
    expect(montoDevuelto(parcial([{ amount: "5000", status: "processed" }, { amount: "1000.00", status: "processed" }, { amount: "900", status: "failed" }]), 18000)).toBe(6000);
  });
  it("no inventa un monto si no lo sabe", () => {
    expect(montoDevuelto(parcial([]), 18000)).toBeNull();
    expect(montoDevuelto({ ...orden, status: "canceled", status_detail: "canceled" }, 18000)).toBeNull();
  });
});

describe("pasos del pedido en el panel", () => {
  const p = (estado: EstadoPedido, medio_pago: "mercado_pago" | "transferencia" = "transferencia", mas = {}) =>
    ({ estado, medio_pago, pagado_en: estado === "esperando_pago" ? null : "2026-12-25", total: 100, devuelto: 0, ...mas });
  it.each<[EstadoPedido, Paso, EstadoPedido | null]>([
    ["esperando_pago", "pagado", "pagado"], ["esperando_pago", "enviado", null], ["esperando_pago", "entregado", null],
    ["pagado", "enviado", "enviado"], ["pagado", "entregado", "entregado"], ["pagado", "volver", "esperando_pago"],
    ["enviado", "entregado", "entregado"], ["enviado", "volver", "pagado"], ["entregado", "volver", "enviado"],
    ["entregado", "cancelado", null], ["cancelado", "pagado", null], ["cancelado", "volver", "pagado"],
  ])("%s + %s = %s", (estado, paso, hasta) => expect(destino(p(estado), paso)).toBe(hasta));
  it("los pagos de Mercado Pago no se marcan ni se deshacen a mano", () => {
    expect(destino(p("esperando_pago", "mercado_pago"), "pagado")).toBeNull();
    expect(destino(p("pagado", "mercado_pago"), "volver")).toBeNull();
  });
  it("un cancelado vuelve según si estaba pagado, salvo que se haya devuelto todo", () => {
    expect(destino(p("cancelado", "transferencia", { pagado_en: null }), "volver")).toBe("esperando_pago");
    expect(destino(p("cancelado", "mercado_pago", { devuelto: 100 }), "volver")).toBeNull();
  });
  it("ignora pasos inventados", () => expect(destino(p("pagado"), "borrar" as Paso)).toBeNull());
});

it.each([
  ["11 5555 0134", "5491155550134"], ["+54 9 11 5555-0134", "5491155550134"], ["54 11 5555 0134", "5491155550134"],
  ["011 5555 0134", "5491155550134"], ["11 15 5555 0134", "5491155550134"], ["0351 15 555 0134", "5493515550134"],
  ["2901 15 55 0134", "5492901550134"], ["+598 91 234 567", "59891234567"],
])("WhatsApp de %s", (escrito, link) => expect(celularWhatsapp(escrito)).toBe(link));

describe("ajustes", () => {
  const bien = { alias: " ave.ropa ", titular: "Ana  Paz", titulo: "Hola", foto: null };
  it("limpia los espacios y acepta no tener alias", () => {
    expect(revisarAjustes(bien)).toEqual({ ajustes: { alias: "ave.ropa", titular: "Ana Paz", titulo: "Hola", foto: null } });
    expect(revisarAjustes({ ...bien, alias: "" })).toHaveProperty("ajustes");
  });
  it.each([["alias", "corto"], ["alias", "con espacios"], ["alias", "a".repeat(21)], ["titulo", " "], ["titulo", "a".repeat(81)], ["titular", "a".repeat(101)]])(
    "rechaza %s inválido: %s", (campo, valor) => expect(revisarAjustes({ ...bien, [campo]: valor })).toHaveProperty("error"));
  it("usa los datos del entorno solo hasta que se guardan otros", () => {
    vi.stubEnv("TRANSFERENCIA_ALIAS", "del.entorno");
    vi.stubEnv("TRANSFERENCIA_TITULAR", "");
    expect(elegirTransferencia({ transferencia_alias: null, transferencia_titular: null })).toEqual({ alias: "del.entorno", titular: null });
    expect(elegirTransferencia({ transferencia_alias: "del.panel", transferencia_titular: "Ana" })).toEqual({ alias: "del.panel", titular: "Ana" });
    expect(elegirTransferencia({ transferencia_alias: "", transferencia_titular: null })).toBeNull();
  });
});
