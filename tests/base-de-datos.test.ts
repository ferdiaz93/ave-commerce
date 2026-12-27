import { readdirSync, readFileSync } from "node:fs";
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
  for (const archivo of readdirSync("supabase/migrations").sort()) {
    await db.exec(readFileSync(`supabase/migrations/${archivo}`, "utf8"));
  }
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(`
    insert into auth.users values ('${ADMIN}'), ('${OTRA}');
    insert into public.administradoras (user_id) values ('${ADMIN}');
    insert into public.pedidos (medio_pago, cliente_nombre, cliente_celular, cliente_email, total)
      values ('transferencia', 'Prueba', '1155550134', 'prueba@ejemplo.com', 38900);
    insert into public.pedido_items (pedido_id, producto_id, producto_nombre, talle, color, precio_unitario, cantidad, lista_precios)
      select p.id, x.id, x.nombre, 'M', 'Amarillo', 38900, 1, 'minorista'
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
  it("no elimina productos", async () => {
    expect(await como("authenticated", "delete from productos returning id", OTRA)).toHaveLength(0);
    await expect(como("anon", "delete from productos")).rejects.toThrow(/permission denied/);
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

const NUEVO = {
  nombre: "Buzo Zorzal", slug: "buzo-zorzal", descripcion: "", precio_minorista: 1000, precio_mayorista: 800,
  precio_oferta: null, visible: true,
  variantes: [
    { talle: "S", color: "Rojo", color_hex: "#FF0000", disponible: true, orden: 0 },
    { talle: "M", color: "Rojo", color_hex: "#FF0000", disponible: false, orden: 1 },
  ],
  medios: [{ cloudinary_id: "a", tipo: "foto", orden: 0 }, { cloudinary_id: "b", tipo: "foto", orden: 1 }],
};
const literal = (x: unknown) => `'${JSON.stringify(x)}'::jsonb`;

describe("guardar_producto", () => {
  it("crea con un slug distinto si ya existe, y al editar reemplaza variantes y fotos", async () => {
    await db.transaction(async (tx) => {
      await tx.query("select set_config('test.uid', $1, true)", [ADMIN]);
      await tx.exec("set local role authenticated");
      const { rows } = await tx.query<{ id: string }>(`select guardar_producto(null, ${literal(NUEVO)}) as id`);
      const id = rows[0].id;
      expect((await tx.query("select slug from productos where id = $1", [id])).rows).toEqual([{ slug: "buzo-zorzal-2" }]);
      const antes = (await tx.query<{ id: string }>("select id from variantes where producto_id = $1 and talle = 'M'", [id])).rows;

      const extras = "select minimo_mayorista, destacado, peso_gramos from productos where id = $1";
      expect((await tx.query(extras, [id])).rows).toEqual([{ minimo_mayorista: 6, destacado: false, peso_gramos: null }]);
      await tx.query(`select guardar_producto('${id}', ${literal({ ...NUEVO, minimo_mayorista: 12, destacado: true, peso_gramos: 450 })})`);

      const editado = {
        ...NUEVO, nombre: "Otro", slug: "otro",
        variantes: [{ ...NUEVO.variantes[1], disponible: true }],
        medios: [{ cloudinary_id: "b", tipo: "foto", orden: 0 }, { cloudinary_id: "c", tipo: "video", orden: 1 }],
      };
      await tx.query(`select guardar_producto('${id}', ${literal(editado)})`);
      // Si no se mandan, se conservan.
      expect((await tx.query(extras, [id])).rows).toEqual([{ minimo_mayorista: 12, destacado: true, peso_gramos: 450 }]);
      // Mandarlo vacío sí lo borra: vuelve a valer el de la categoría.
      await tx.query(`select guardar_producto('${id}', ${literal({ ...editado, peso_gramos: null })})`);
      expect((await tx.query(extras, [id])).rows).toMatchObject([{ peso_gramos: null }]);
      expect((await tx.query("select nombre, slug from productos where id = $1", [id])).rows).toEqual([{ nombre: "Otro", slug: "buzo-zorzal-2" }]);
      expect((await tx.query("select id, disponible from variantes where producto_id = $1", [id])).rows).toEqual([{ id: antes[0].id, disponible: true }]);
      expect((await tx.query("select cloudinary_id from producto_medios where producto_id = $1 order by orden", [id])).rows).toEqual([{ cloudinary_id: "b" }, { cloudinary_id: "c" }]);
      await tx.rollback();
    });
  });
  it("no la usa quien no es administradora", async () => {
    await expect(como("authenticated", `select guardar_producto(null, ${literal(NUEVO)})`, OTRA)).rejects.toThrow(/Sin permiso/);
    await expect(como("anon", `select guardar_producto(null, ${literal(NUEVO)})`)).rejects.toThrow(/permission denied/);
  });
});

describe("ajustar_precios", () => {
  const ajustar = (args: string, usuario = ADMIN) =>
    como<Record<string, unknown>>("authenticated", `select * from ajustar_precios(${args})`, usuario);
  const precios = async () =>
    (await db.query("select slug, precio_minorista mi, precio_mayorista ma, precio_oferta ofe from productos order by slug")).rows;

  it("muestra sin cambiar nada y después aplica exactamente lo mismo", async () => {
    const antes = await precios();
    const vista = await ajustar("10, null, true, true, false");
    expect(await precios()).toEqual(antes);
    expect(vista.find((f) => f.nombre === "Remera Calandria")).toMatchObject({
      minorista_despues: 25200, mayorista_despues: 14500, oferta_antes: 18900, oferta_despues: 20800, valido: true,
    });
    await db.exec("begin");
    await db.query("select set_config('test.uid', $1, true)", [ADMIN]);
    await db.exec("set local role authenticated");
    const aplicado = (await db.query("select * from ajustar_precios(10, null, true, true, true)")).rows;
    const despues = (await db.query("select nombre, precio_minorista mi from productos order by nombre")).rows;
    await db.exec("rollback");
    expect(aplicado).toEqual(vista);
    expect(despues).toEqual(vista.map((f) => ({ nombre: f.nombre, mi: f.minorista_despues })));
  });
  it("respeta la categoría y el tipo de precio", async () => {
    const { rows } = await db.query<{ id: string }>("select id from categorias where slug = 'buzos'");
    const vista = await ajustar(`10, '${rows[0].id}', false, true, false`);
    expect(vista).toHaveLength(2);
    expect(vista.every((f) => f.minorista_antes === f.minorista_despues)).toBe(true);
  });
  it("marca lo que quedaría mal y no aplica nada", async () => {
    const antes = await precios();
    expect((await ajustar("100, null, false, true, false")).some((f) => !f.valido)).toBe(true);
    await expect(ajustar("100, null, false, true, true")).rejects.toThrow(/mayorista_no_supera/);
    expect(await precios()).toEqual(antes);
  });
  it("deja vacío el precio que un producto no tiene", async () => {
    await db.exec("begin");
    try {
      await db.exec("update productos set precio_mayorista = null where slug = 'buzo-zorzal'; update productos set precio_minorista = null where slug = 'pantalon-hornero'");
      await db.query("select set_config('test.uid', $1, true)", [ADMIN]);
      await db.exec("set local role authenticated");
      const filas = async (args: string) => (await db.query<Record<string, unknown>>(`select * from ajustar_precios(${args})`)).rows;
      const porMayor = await filas("10, null, false, true, false");
      expect(porMayor.map((f) => f.nombre)).not.toContain("Buzo Zorzal");
      expect(porMayor.map((f) => f.nombre)).toContain("Pantalón Hornero");
      expect((await filas("10, null, true, true, true")).every((f) => f.valido)).toBe(true);
      expect((await precios()).filter((p) => ["buzo-zorzal", "pantalon-hornero"].includes((p as { slug: string }).slug))).toEqual([
        { slug: "buzo-zorzal", mi: 44000, ma: null, ofe: null }, { slug: "pantalon-hornero", mi: null, ma: 32800, ofe: null },
      ]);
    } finally {
      await db.exec("rollback");
    }
  });
  it("rechaza porcentajes absurdos y usuarias sin permiso", async () => {
    await expect(ajustar("0, null, true, true, false")).rejects.toThrow(/fuera de rango/);
    await expect(ajustar("10, null, true, true, true", OTRA)).rejects.toThrow(/Sin permiso/);
  });
});

describe("reglas de los datos", () => {
  it("rechaza precios incoherentes", async () => {
    await expect(db.query("update productos set precio_mayorista = precio_minorista + 1")).rejects.toThrow(/mayorista_no_supera/);
    await expect(db.query("update productos set precio_oferta = precio_minorista")).rejects.toThrow(/oferta_menor/);
    await expect(db.query("update productos set precio_minorista = null, precio_mayorista = null, precio_oferta = null")).rejects.toThrow(/algun_precio/);
    await expect(db.query("update productos set precio_minorista = null where precio_oferta is not null")).rejects.toThrow(/oferta_con_minorista/);
  });
  it("al eliminar un producto borra lo suyo y conserva el detalle del pedido", async () => {
    const [{ id }] = await como<{ id: string }>("authenticated", "delete from productos where slug = 'buzo-zorzal' returning id", ADMIN);
    for (const tabla of ["variantes", "producto_medios"])
      expect((await db.query(`select id from ${tabla} where producto_id = '${id}'`)).rows).toEqual([]);
    const { rows } = await db.query("select producto_id, producto_nombre, precio_unitario from pedido_items");
    expect(rows).toEqual([{ producto_id: null, producto_nombre: "Buzo Zorzal", precio_unitario: 38900 }]);
  });
});

describe("pedidos de la tienda", () => {
  const ID = "10000000-0000-4000-8000-000000000001";
  const guardar = (nombre = "Ana") => `select guardar_pedido(jsonb_build_object(
    'id', '${ID}', 'medio_pago', 'mercado_pago', 'cliente_nombre', '${nombre}', 'cliente_celular', '1155550134',
    'cliente_email', 'ana@ejemplo.com', 'items', (select jsonb_agg(jsonb_build_object(
      'producto_id', p.id, 'producto_nombre', p.nombre, 'talle', 'M', 'color', 'Azul',
      'precio_unitario', case p.slug when 'vestido-tijereta' then 27200 else 18900 end,
      'cantidad', case p.slug when 'vestido-tijereta' then 6 else 1 end,
      'lista_precios', case p.slug when 'vestido-tijereta' then 'mayorista' else 'minorista' end))
      from public.productos p where p.slug in ('vestido-tijereta', 'remera-calandria'))))`;

  it("solo los crea el servidor", async () => {
    await expect(como("anon", guardar())).rejects.toThrow(/permission denied/);
    await expect(como("authenticated", guardar(), ADMIN)).rejects.toThrow(/permission denied/);
  });
  it("calcula el total y mezcla precios por menor y por mayor", async () => {
    await como("service_role", guardar());
    const [pedido] = await como<{ total: number; estado: string }>("service_role", `select total, estado from pedidos where id = '${ID}'`);
    expect(pedido).toEqual({ total: 6 * 27200 + 18900, estado: "esperando_pago" });
    const items = await como<{ lista_precios: string; variante_id: string | null }>(
      "service_role", `select lista_precios, variante_id from pedido_items where pedido_id = '${ID}' order by lista_precios`);
    expect(items.map((i) => i.lista_precios)).toEqual(["mayorista", "minorista"]);
    expect(items.every((i) => i.variante_id)).toBe(true);
  });
  it("no se duplica ni cambia si se reintenta", async () => {
    await como("service_role", guardar("Otra"));
    expect(await como("service_role", `select cliente_nombre from pedidos where id = '${ID}'`)).toEqual([{ cliente_nombre: "Ana" }]);
    expect(await como("service_role", `select id from pedido_items where pedido_id = '${ID}'`)).toHaveLength(2);
  });
});

describe("envío en el pedido", () => {
  const pedido = (n: number, mas: object) => `select guardar_pedido(${literal({
    id: `20000000-0000-4000-8000-00000000000${n}`, medio_pago: "mercado_pago", cliente_nombre: "Ana", cliente_celular: "1155550134", cliente_email: "ana@ejemplo.com",
    items: [{ producto_id: null, producto_nombre: "Buzo", talle: "M", color: "Azul", precio_unitario: 1000, cantidad: 2, lista_precios: "minorista" }], ...mas,
  })})`;
  const leer = async (n: number) =>
    (await db.query("select entrega, envio, total, destino from pedidos where id = $1", [`20000000-0000-4000-8000-00000000000${n}`])).rows[0];
  it("sin datos de entrega queda para coordinar, sin costo", async () => {
    await como("service_role", pedido(1, {}));
    await como("service_role", pedido(2, { entrega: "retiro", destino: null }));
    expect(await leer(1)).toEqual({ entrega: "coordinar", envio: 0, total: 2000, destino: null });
    expect(await leer(2)).toMatchObject({ entrega: "retiro", total: 2000 });
  });
  it("suma el envío al total", async () => {
    await como("service_role", pedido(3, { entrega: "domicilio", envio: 500, destino: { calle: "a" } }));
    expect(await leer(3)).toEqual({ entrega: "domicilio", envio: 500, total: 2500, destino: { calle: "a" } });
  });
  it.each([
    [{ entrega: "domicilio", envio: 500 }, /destino_segun_entrega/], [{ entrega: "retiro", envio: 500 }, /envio_segun_entrega/],
    [{ entrega: "domicilio", envio: -1, destino: { calle: "a" } }, /check constraint/], [{ entrega: "paloma" }, /check constraint/],
  ])("rechaza %j", async (mas, motivo) => {
    await expect(como("service_role", pedido(4, mas))).rejects.toThrow(motivo);
  });
  it("el panel no puede cambiar el costo ni la dirección", async () => {
    await expect(como("authenticated", "update pedidos set envio = 0", ADMIN)).rejects.toThrow(/permission denied/);
    await expect(como("authenticated", "update pedidos set destino = null", ADMIN)).rejects.toThrow(/permission denied/);
  });
});

describe("panel de pedidos y ajustes", () => {
  it("no deja cambiar el total ni los datos del cliente", async () => {
    await expect(como("authenticated", "update pedidos set total = 1", ADMIN)).rejects.toThrow(/permission denied/);
    await expect(como("authenticated", "update pedidos set devuelto = 1", ADMIN)).rejects.toThrow(/permission denied/);
    expect((await como("authenticated", "update pedidos set numero_seguimiento = 'A1' returning id", ADMIN)).length).toBeGreaterThan(0);
    expect(await como("authenticated", "update pedidos set numero_seguimiento = 'A2' returning id", OTRA)).toHaveLength(0);
  });
  it("el resumen cuenta las ventas del mes, sin cancelados ni devoluciones", async () => {
    await db.transaction(async (tx) => {
      await tx.exec(`
        delete from public.pedidos;
        insert into public.pedidos (estado, medio_pago, cliente_nombre, cliente_celular, cliente_email, total, devuelto, pagado_en) values
          ('pagado', 'mercado_pago', 'a', '1', 'a', 1000, 0, now()),
          ('entregado', 'mercado_pago', 'a', '1', 'a', 1000, 300, now()),
          ('entregado', 'mercado_pago', 'a', '1', 'a', 1000, 1000, now()),
          ('cancelado', 'transferencia', 'a', '1', 'a', 1000, 0, now()),
          ('entregado', 'transferencia', 'a', '1', 'a', 1000, 0, now() - interval '40 days'),
          ('esperando_pago', 'transferencia', 'a', '1', 'a', 1000, 0, null),
          ('esperando_pago', 'mercado_pago', 'a', '1', 'a', 1000, 0, null);
        select set_config('test.uid', '${ADMIN}', true); set local role authenticated;`);
      const leer = async () => (await tx.query("select ventas::int, vendidos::int, para_entregar::int, transferencias::int from resumen_pedidos()")).rows[0];
      expect(await leer()).toEqual({ ventas: 1700, vendidos: 2, para_entregar: 1, transferencias: 1 });
      await tx.query("select set_config('test.uid', $1, true)", [OTRA]);
      expect(await leer()).toEqual({ ventas: 0, vendidos: 0, para_entregar: 0, transferencias: 0 });
      await tx.rollback();
    });
  });
  it("el resumen separa los envíos y no cuenta dos veces lo devuelto", async () => {
    await db.transaction(async (tx) => {
      const destino = `'{"calle":"a"}'`;
      await tx.exec(`
        delete from public.pedidos;
        insert into public.pedidos (estado, medio_pago, cliente_nombre, cliente_celular, cliente_email, total, envio, entrega, destino, devuelto, pagado_en) values
          ('pagado', 'mercado_pago', 'a', '1', 'a', 1000, 200, 'domicilio', ${destino}, 0, now()),
          ('enviado', 'mercado_pago', 'a', '1', 'a', 1000, 200, 'sucursal', ${destino}, 900, now()),
          ('entregado', 'mercado_pago', 'a', '1', 'a', 1000, 200, 'domicilio', ${destino}, 1000, now());
        select set_config('test.uid', '${ADMIN}', true); set local role authenticated;`);
      expect((await tx.query("select ventas::int, envios::int, vendidos::int from resumen_pedidos()")).rows).toEqual([{ ventas: 800, envios: 300, vendidos: 2 }]);
      await tx.rollback();
    });
  });
  it("guarda juntos los datos de envío y los pesos, solo la administradora", async () => {
    const [{ id }] = (await db.query<{ id: string }>("select id from categorias where slug = 'buzos'")).rows;
    const paquetes = [{ nombre: "Bolsa", largo: 30, ancho: 20, alto: 10, hasta: 1000 }];
    const guardar = (mas = {}) => `select guardar_envios(${literal({ origen: "1425", paquetes, pesos: [{ id, peso: 500 }], ...mas })})`;
    await como("authenticated", guardar(), ADMIN);
    expect((await db.query("select envio_origen, paquetes from configuracion")).rows).toEqual([{ envio_origen: "1425", paquetes }]);
    expect((await db.query("select peso_gramos from categorias order by slug")).rows).toEqual([500, null, null, null].map((peso_gramos) => ({ peso_gramos })));
    // Si algo está mal, no se guarda nada.
    await expect(como("authenticated", guardar({ origen: "5000", pesos: [{ id, peso: 0 }] }), ADMIN)).rejects.toThrow(/check constraint/);
    expect((await db.query("select envio_origen from configuracion")).rows).toEqual([{ envio_origen: "1425" }]);
    await expect(como("authenticated", guardar(), OTRA)).rejects.toThrow(/Sin permiso/);
    await expect(como("anon", guardar())).rejects.toThrow(/permission denied/);
    await expect(como("anon", "select paquetes from configuracion")).rejects.toThrow(/permission denied/);
  });
  it("el banner es público, pero el alias no", async () => {
    expect(await como("anon", "select banner_titulo, banner_foto from configuracion")).toHaveLength(1);
    await expect(como("anon", "select transferencia_alias from configuracion")).rejects.toThrow(/permission denied/);
    await expect(como("anon", "update configuracion set banner_titulo = 'x'")).rejects.toThrow(/permission denied/);
    await expect(como("anon", "select * from resumen_pedidos()")).rejects.toThrow(/permission denied/);
    expect(await como("authenticated", "select id from configuracion", OTRA)).toHaveLength(0);
    expect(await como("authenticated", "update configuracion set banner_titulo = 'x' returning id", OTRA)).toHaveLength(0);
  });
  it("la administradora cambia los ajustes, que son una sola fila", async () => {
    expect(await como("authenticated", "update configuracion set transferencia_alias = 'ave.ropa' returning id", ADMIN)).toHaveLength(1);
    await expect(db.query("insert into configuracion default values")).rejects.toThrow(/duplicate key/);
  });
});
