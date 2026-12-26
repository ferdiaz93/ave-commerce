import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { escribirDescripcion, iaLista } from "../src/lib/descripcion-ia";

vi.mock("server-only", () => ({}));

const PEDIDO = { claves: "frisa, capucha", nombre: "Buzo Zorzal", categoria: "Buzos" };
const palabras = (n: number) => Array(n).fill("buzo").join(" ");
const salida = (text: string) => ({ type: "model_output", content: [{ type: "text", text }] });
const respuesta = (steps: unknown[], status = "completed") => Response.json({ id: "v1_1", object: "interaction", status, steps });
const falla = (status: number, code: string) => Response.json({ error: { code, message: "x" } }, { status });

let red: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "clave-de-prueba");
  vi.stubEnv("GEMINI_API", "https://ia.test");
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
  red.mockResolvedValue(respuesta([{ type: "thought", signature: "f", content: [{ type: "text", text: "pienso" }] }, salida(`\n${palabras(30)}. \n\n${palabras(30)}\n`)]));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ texto: `${palabras(30)}.\n\n${palabras(30)}` });
  const [url, init] = red.mock.calls[0];
  expect(url).toBe("https://ia.test/v1beta/interactions");
  const cuerpo = JSON.parse(String(init?.body));
  expect(cuerpo).toMatchObject({ model: "gemini-3.5-flash-lite", store: false });
  expect(JSON.parse(cuerpo.input)).toEqual({ nombre: "Buzo Zorzal", categoria: "Buzos", palabras_clave: "frisa, capucha" });
});

it.each([
  ["un texto cortado", () => respuesta([salida("Buzo de")], "incomplete")],
  ["una respuesta vacía", () => respuesta([])],
  ["un texto que no entra en la descripción", () => respuesta([salida("a".repeat(4001))])],
  ["una clave inválida", () => falla(401, "authentication")],
  ["un proyecto sin verificar", () => falla(403, "permission_denied")],
  ["una respuesta que no es JSON", () => new Response("<html>")],
])("no devuelve texto con %s", async (_, r) => {
  red.mockImplementation(async () => r());
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "otra" });
  expect(red).toHaveBeenCalledTimes(1);
});

it("anota el motivo aunque el error llegue dentro de una lista", async () => {
  red.mockResolvedValue(Response.json([{ error: { code: 400, message: "API key not valid." } }], { status: 400 }));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "otra" });
  expect(console.error).toHaveBeenCalledWith("Falló la IA:", 400, 400, "API key not valid.");
});

it.each([49, 91])("con %i palabras prueba una vez más", async (n) => {
  red.mockResolvedValueOnce(respuesta([salida(palabras(n))])).mockResolvedValueOnce(respuesta([salida(palabras(50))]));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ texto: palabras(50) });
  const cuerpo = JSON.parse(String(red.mock.calls[1][1]?.body));
  expect(JSON.parse(cuerpo.input)).toMatchObject({ version_anterior: palabras(n), palabras_version_anterior: n });
});

it("si ninguno respeta el largo, se queda con el más cercano", async () => {
  red.mockResolvedValueOnce(respuesta([salida(palabras(45))])).mockResolvedValueOnce(respuesta([salida(palabras(30))]));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ texto: palabras(45) });
});

it("si el segundo intento falla, se queda con el primero", async () => {
  red.mockResolvedValueOnce(respuesta([salida("Buzo.")])).mockResolvedValueOnce(falla(429, "quota_exceeded"));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ texto: "Buzo." });
  expect(red).toHaveBeenCalledTimes(2);
});

it("distingue el límite gratis, sin reintentar", async () => {
  red.mockImplementation(async () => falla(429, "quota_exceeded"));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "limite" });
  expect(red).toHaveBeenCalledTimes(1);
});

it("reintenta una sola vez si el servicio está caído", async () => {
  red.mockImplementation(async () => falla(503, "service_unavailable"));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "otra" });
  expect(red).toHaveBeenCalledTimes(2);
  red.mockReset().mockResolvedValueOnce(falla(503, "service_unavailable")).mockResolvedValueOnce(respuesta([salida(palabras(90))]));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ texto: palabras(90) });
});

it("si no hay conexión, avisa sin romperse", async () => {
  red.mockRejectedValue(new TypeError("fetch failed"));
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "otra" });
});

it("sin clave está apagada y no consulta nada", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  expect(iaLista()).toBe(false);
  expect(await escribirDescripcion(PEDIDO)).toEqual({ falla: "otra" });
  expect(red).not.toHaveBeenCalled();
});
