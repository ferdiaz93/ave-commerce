-- Primera etapa del envío: pesos, paquetes, y entrega y costo en cada pedido.
-- Todo tiene un valor inicial: la tienda anterior sigue funcionando igual.

-- Pesos y paquetes ---------------------------------------------------------

-- Peso de una prenda. El del producto manda; si está vacío, vale el de su
-- categoría. Si faltan los dos, no se puede cotizar.
alter table public.categorias
  add column peso_gramos integer check (peso_gramos between 1 and 50000);
alter table public.productos
  add column peso_gramos integer check (peso_gramos between 1 and 50000);

alter table public.configuracion
  -- Código postal desde donde se despacha.
  add column envio_origen text check (envio_origen ~ '^[0-9]{4}$'),
  -- Lista de {nombre, largo, ancho, alto, hasta}: medidas en cm, "hasta" en gramos.
  add column paquetes jsonb not null default '[]' check (jsonb_typeof(paquetes) = 'array');

-- Guarda juntos los ajustes de envío y el peso de cada categoría.
create function public.guardar_envios(p_datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  update public.configuracion set
    envio_origen = p_datos ->> 'origen', paquetes = p_datos -> 'paquetes'
  where id;
  update public.categorias c set peso_gramos = n.peso
  from jsonb_to_recordset(p_datos -> 'pesos') as n (id uuid, peso integer)
  where c.id = n.id;
end;
$$;
revoke all on function public.guardar_envios(jsonb) from public, anon;
grant execute on function public.guardar_envios(jsonb) to authenticated;

-- Igual que antes, y además guarda el peso.
create or replace function public.guardar_producto(p_id uuid, p_datos jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_base text := p_datos ->> 'slug';
  v_slug text := v_base;
  v_n integer := 1;
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;

  if v_id is null then
    while exists (select 1 from public.productos p where p.slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    insert into public.productos
      (categoria_id, nombre, slug, descripcion, precio_minorista, precio_mayorista, precio_oferta, visible,
       minimo_mayorista, destacado, peso_gramos)
    values (
      (p_datos ->> 'categoria_id')::uuid, p_datos ->> 'nombre', v_slug, p_datos ->> 'descripcion',
      (p_datos ->> 'precio_minorista')::integer, (p_datos ->> 'precio_mayorista')::integer,
      (p_datos ->> 'precio_oferta')::integer, (p_datos ->> 'visible')::boolean,
      coalesce((p_datos ->> 'minimo_mayorista')::integer, 6), coalesce((p_datos ->> 'destacado')::boolean, false),
      (p_datos ->> 'peso_gramos')::integer
    ) returning id into v_id;
  else
    -- El slug no cambia al editar, para no romper links ya compartidos.
    update public.productos set
      categoria_id = (p_datos ->> 'categoria_id')::uuid,
      nombre = p_datos ->> 'nombre',
      descripcion = p_datos ->> 'descripcion',
      precio_minorista = (p_datos ->> 'precio_minorista')::integer,
      precio_mayorista = (p_datos ->> 'precio_mayorista')::integer,
      precio_oferta = (p_datos ->> 'precio_oferta')::integer,
      visible = (p_datos ->> 'visible')::boolean,
      minimo_mayorista = coalesce((p_datos ->> 'minimo_mayorista')::integer, minimo_mayorista),
      destacado = coalesce((p_datos ->> 'destacado')::boolean, destacado),
      -- Un peso vacío es válido (usa el de la categoría): solo se conserva si no lo mandan.
      peso_gramos = case when p_datos ? 'peso_gramos' then (p_datos ->> 'peso_gramos')::integer else peso_gramos end
    where id = v_id;
    if not found then
      raise exception 'El producto no existe' using errcode = 'P0002';
    end if;
  end if;

  delete from public.variantes v
  where v.producto_id = v_id and not exists (
    select 1 from jsonb_to_recordset(p_datos -> 'variantes') as n (talle text, color text)
    where n.talle = v.talle and n.color = v.color
  );
  insert into public.variantes (producto_id, talle, color, color_hex, disponible, orden)
  select v_id, n.talle, n.color, n.color_hex, n.disponible, n.orden
  from jsonb_to_recordset(p_datos -> 'variantes')
    as n (talle text, color text, color_hex text, disponible boolean, orden integer)
  on conflict (producto_id, talle, color) do update
    set color_hex = excluded.color_hex, disponible = excluded.disponible, orden = excluded.orden;

  delete from public.producto_medios m
  where m.producto_id = v_id and not exists (
    select 1 from jsonb_to_recordset(p_datos -> 'medios') as n (cloudinary_id text)
    where n.cloudinary_id = m.cloudinary_id
  );
  insert into public.producto_medios (producto_id, cloudinary_id, tipo, orden)
  select v_id, n.cloudinary_id, n.tipo, n.orden
  from jsonb_to_recordset(p_datos -> 'medios') as n (cloudinary_id text, tipo text, orden integer)
  on conflict (producto_id, cloudinary_id) do update set orden = excluded.orden;

  return v_id;
end;
$$;

-- Entrega y costo en el pedido ---------------------------------------------

alter table public.pedidos
  add column entrega text not null default 'coordinar'
    check (entrega in ('coordinar', 'retiro', 'domicilio', 'sucursal')),
  -- Lo que pagó el cliente por el envío. Está incluido en el total.
  add column envio integer not null default 0 check (envio >= 0),
  -- Dirección, o sucursal del correo. Es una copia: no cambia después.
  add column destino jsonb,
  add constraint destino_segun_entrega check ((entrega in ('domicilio', 'sucursal')) = (destino is not null)),
  add constraint envio_segun_entrega check (envio = 0 or entrega in ('domicilio', 'sucursal')),
  add constraint envio_incluido_en_total check (envio <= total);

create or replace function public.guardar_pedido(p_datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := (p_datos ->> 'id')::uuid;
  v_envio integer := coalesce((p_datos ->> 'envio')::integer, 0);
begin
  insert into public.pedidos
    (id, medio_pago, cliente_nombre, cliente_celular, cliente_email, entrega, destino, envio, total)
  select v_id, p_datos ->> 'medio_pago', p_datos ->> 'cliente_nombre',
    p_datos ->> 'cliente_celular', p_datos ->> 'cliente_email',
    coalesce(p_datos ->> 'entrega', 'coordinar'), nullif(p_datos -> 'destino', 'null'::jsonb), v_envio,
    v_envio + (select sum(n.precio_unitario * n.cantidad)
      from jsonb_to_recordset(p_datos -> 'items') as n (precio_unitario integer, cantidad integer))
  on conflict (id) do nothing;
  if not found then
    return;
  end if;

  insert into public.pedido_items
    (pedido_id, producto_id, variante_id, producto_nombre, talle, color, precio_unitario, cantidad, lista_precios)
  select v_id, n.producto_id, v.id, n.producto_nombre, n.talle, n.color, n.precio_unitario, n.cantidad, n.lista_precios
  from jsonb_to_recordset(p_datos -> 'items') as n (producto_id uuid, producto_nombre text, talle text,
    color text, precio_unitario integer, cantidad integer, lista_precios text)
  left join public.variantes v
    on v.producto_id = n.producto_id and v.talle = n.talle and v.color = n.color;
end;
$$;

-- El resumen separa las ventas de prendas de lo cobrado por envíos. Si hubo una
-- devolución parcial, se descuenta primero de las prendas.
drop function public.resumen_pedidos();
create function public.resumen_pedidos()
returns table (ventas bigint, envios bigint, vendidos bigint, para_entregar bigint, transferencias bigint)
language sql stable security invoker set search_path = ''
as $$
  with mes as (
    select date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')
      at time zone 'America/Argentina/Buenos_Aires' as desde
  )
  select
    coalesce(sum(greatest(p.total - p.envio - p.devuelto, 0))
      filter (where p.pagado_en >= mes.desde and p.estado <> 'cancelado'), 0)::bigint,
    coalesce(sum(least(p.envio, greatest(p.total - p.devuelto, 0)))
      filter (where p.pagado_en >= mes.desde and p.estado <> 'cancelado'), 0)::bigint,
    count(*) filter (where p.pagado_en >= mes.desde and p.estado <> 'cancelado' and p.devuelto < p.total),
    count(*) filter (where p.estado = 'pagado'),
    count(*) filter (where p.estado = 'esperando_pago' and p.medio_pago = 'transferencia')
  from public.pedidos p, mes;
$$;
revoke all on function public.resumen_pedidos() from public, anon;
grant execute on function public.resumen_pedidos() to authenticated;
