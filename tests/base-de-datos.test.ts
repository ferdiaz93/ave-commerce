import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Aplica la migración real en un Postgres en memoria, imitando los roles y la
// tabla auth.users que Supabase ya trae.
const ADMIN = "00000000-0000-0000-0000-000000000001";
const OTRA = "00000000-0000-0000-0000-000000000002";
let db: PGlite;

async function como<T = Record<string, unknown>>(rol: string, sql: string, usuario = "") {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [usuario]);
    await tx.exec(`set local role ${rol}`);
    return (await tx.query<T>(sql)).rows;
  });
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/20261224000000_base.sql", "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(`
    insert into auth.users values ('${ADMIN}'), ('${OTRA}');
    insert into public.administradoras (user_id) values ('${ADMIN}');
    insert into public.pedidos (medio_pago, lista_precios, cliente_nombre, cliente_celular, cliente_email, total)
      values ('transferencia', 'minorista', 'Prueba', '1155550134', 'prueba@ejemplo.com', 38900);
    insert into public.pedido_items (pedido_id, producto_id, producto_nombre, talle, color, precio_unitario, cantidad)
      select p.id, x.id, x.nombre, 'M', 'Amarillo', 38900, 1
      from public.pedidos p, public.productos x where x.slug = 'buzo-zorzal';
  `);
});
afterAll(() => db.close());

describe("visitantes", () => {
  it("ven solo los productos visibles y sus variantes", async () => {
    const productos = await como<{ slug: string }>("anon", "select slug from productos");
    expect(productos).toHaveLength(4);
    expect(productos.map((p) => p.slug)).not.toContain("buzo-carancho");
    expect(await como("anon", "select id from variantes")).toHaveLength(4 * 8);
  });
  it.each(["pedidos", "pedido_items", "administradoras"])("no acceden a %s", async (tabla) => {
    await expect(como("anon", `select * from ${tabla}`)).rejects.toThrow(/permission denied/);
  });
  it("no pueden modificar precios ni crear pedidos", async () => {
    await expect(como("anon", "update productos set precio_minorista = 1")).rejects.toThrow(/permission denied/);
    await expect(como("anon", "insert into pedidos default values")).rejects.toThrow(/permission denied/);
  });
});

describe("usuaria con sesión que no es administradora", () => {
  it("no ve pedidos ni productos ocultos", async () => {
    expect(await como("authenticated", "select id from pedidos", OTRA)).toHaveLength(0);
    expect(await como("authenticated", "select id from pedido_items", OTRA)).toHaveLength(0);
    expect(await como("authenticated", "select id from productos", OTRA)).toHaveLength(4);
  });
  it("no modifica productos", async () => {
    const filas = await como("authenticated", "update productos set precio_minorista = 99999 returning id", OTRA);
    expect(filas).toHaveLength(0);
  });
  it("no puede darse permiso de administradora", async () => {
    await expect(
      como("authenticated", `insert into administradoras (user_id) values ('${OTRA}')`, OTRA),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("administradora", () => {
  it("ve todo, incluso lo oculto", async () => {
    expect(await como("authenticated", "select id from productos", ADMIN)).toHaveLength(5);
    expect(await como("authenticated", "select id from pedidos", ADMIN)).toHaveLength(1);
  });
  it("cambia precios y estados de pedidos", async () => {
    expect(
      await como("authenticated", "update productos set precio_minorista = 40000 where slug = 'buzo-zorzal' returning id", ADMIN),
    ).toHaveLength(1);
    expect(await como("authenticated", "update pedidos set estado = 'pagado' returning id", ADMIN)).toHaveLength(1);
  });
});

describe("reglas de los datos", () => {
  it("rechaza precios incoherentes", async () => {
    await expect(db.query("update productos set precio_mayorista = precio_minorista + 1")).rejects.toThrow(/mayorista_no_supera/);
    await expect(db.query("update productos set precio_oferta = precio_minorista")).rejects.toThrow(/oferta_menor/);
  });
  it("conserva el detalle del pedido al borrar el producto", async () => {
    await db.query("delete from productos where slug = 'buzo-zorzal'");
    const { rows } = await db.query("select producto_id, producto_nombre, precio_unitario from pedido_items");
    expect(rows).toEqual([{ producto_id: null, producto_nombre: "Buzo Zorzal", precio_unitario: 38900 }]);
  });
});
