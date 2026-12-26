import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { escribirDescripcion, iaLista } from "../src/lib/descripcion-ia";

vi.mock("server-only", () => ({}));

const PEDIDO = { claves: "frisa, capucha", nombre: "Buzo Zorzal", categoria: "Buzos" };
const respuesta = (content: unknown[], stop_reason = "end_turn") =>
  Response.json({ id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content, stop_reason, usage: { input_tokens: 1, output_tokens: 1 } });
const falla = (status: number) => Response.json({ type: "error", error: { type: "x", message: "x" } }, { status });

let red: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "clave-de-prueba");
  vi.stubEnv("ANTHROPIC_BASE_URL", "https://ia.test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  red = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", red);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("devuelve solo el texto, sin lo que pensó el modelo", async () => {
  red.mockResolvedValue(respuesta([{ type: "thinking", thinking: "", signature: "f" }, { type: "text", text: "\nBuzo de frisa con capucha.\n" }]));
  expect(await escribirDescripcion(PEDIDO)).toBe("Buzo de frisa con capucha.");
  const cuerpo = JSON.parse(String(red.mock.calls[0][1]?.body));
  expect(cuerpo.model).toBe("claude-haiku-5-5");
  expect(JSON.parse(cuerpo.messages[0].content)).toEqual({ nombre: "Buzo Zorzal", categoria: "Buzos", palabras_clave: "frisa, capucha" });
});

it.each([
  ["un texto cortado", () => respuesta([{ type: "text", text: "Buzo de" }], "max_tokens")],
  ["un pedido rechazado", () => respuesta([], "refusal")],
  ["una respuesta vacía", () => respuesta([])],
  ["un texto que no entra en la descripción", () => respuesta([{ type: "text", text: "a".repeat(4001) }])],
  ["una clave inválida", () => falla(401)],
  ["la cuenta sin saldo", () => falla(400)],
])("no devuelve nada con %s", async (_, r) => {
  red.mockImplementation(async () => r());
  expect(await escribirDescripcion(PEDIDO)).toBeNull();
});

it("reintenta una sola vez si el servicio falla", async () => {
  red.mockImplementation(async () => falla(529));
  expect(await escribirDescripcion(PEDIDO)).toBeNull();
  expect(red).toHaveBeenCalledTimes(2);
});

it("sin clave está apagada y no consulta nada", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(iaLista()).toBe(false);
  expect(await escribirDescripcion(PEDIDO)).toBeNull();
  expect(red).not.toHaveBeenCalled();
});
