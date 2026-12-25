import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { armarEmails } from "../src/lib/emails";
import { estadoDePago, firmaValida, pagoCompleto, sePuedePagar, type Orden } from "../src/lib/mercado-pago";
import { revisarPedido } from "../src/lib/pedido";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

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

describe("emails", () => {
  const pedido = {
    id: ID, numero: 1001, medio_pago: "transferencia" as const, total: 163200,
    cliente_nombre: "Ana", cliente_celular: "1155550134", cliente_email: "ana@ejemplo.com",
    items: [{ producto_nombre: "Buzo", talle: "M", color: "Azul", precio_unitario: 27200, cantidad: 6, lista_precios: "mayorista" as const }],
  };
  it("sin dominio propio solo le avisa a la tienda", () => {
    vi.stubEnv("AVISOS_EMAIL", "tienda@ejemplo.com");
    vi.stubEnv("EMAIL_REMITENTE", "");
    const { tienda, cliente } = armarEmails(pedido);
    expect([tienda.para, cliente]).toEqual(["tienda@ejemplo.com", null]);
    expect(tienda.lineas).toContain("6 x Buzo, azul, talle M: $163.200 (por mayor)");
  });
  it("con dominio propio también le escribe al cliente", () => {
    vi.stubEnv("EMAIL_REMITENTE", "ave <pedidos@ejemplo.com>");
    vi.stubEnv("TRANSFERENCIA_ALIAS", "ave.ropa");
    const { cliente } = armarEmails(pedido);
    expect(cliente?.para).toBe("ana@ejemplo.com");
    expect(cliente?.lineas.join(" ")).toContain("alias ave.ropa");
  });
});
