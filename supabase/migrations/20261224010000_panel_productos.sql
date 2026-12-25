-- Funciones del panel de productos. Son "security invoker" (el modo normal):
-- se aplican las políticas de cada tabla, así que solo funcionan para la
-- administradora.

-- Guarda el producto con sus talles, colores y fotos en una sola operación:
-- o se guarda todo, o no se guarda nada.
create function public.guardar_producto(p_id uuid, p_datos jsonb) returns uuid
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
      (categoria_id, nombre, slug, descripcion, precio_minorista, precio_mayorista, precio_oferta, visible)
    values (
      (p_datos ->> 'categoria_id')::uuid, p_datos ->> 'nombre', v_slug, p_datos ->> 'descripcion',
      (p_datos ->> 'precio_minorista')::integer, (p_datos ->> 'precio_mayorista')::integer,
      (p_datos ->> 'precio_oferta')::integer, (p_datos ->> 'visible')::boolean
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
      visible = (p_datos ->> 'visible')::boolean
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

alter table public.producto_medios
  add constraint producto_medios_unico unique (producto_id, cloudinary_id);

-- Sube o baja precios por porcentaje, redondeando a la centena. Con
-- p_aplicar = false solo devuelve cómo quedarían, con la misma cuenta.
-- La oferta acompaña al precio minorista.
create function public.ajustar_precios(
  p_porcentaje numeric, p_categoria uuid, p_minorista boolean, p_mayorista boolean, p_aplicar boolean
) returns table (
  id uuid, nombre text,
  minorista_antes integer, minorista_despues integer,
  mayorista_antes integer, mayorista_despues integer,
  oferta_antes integer, oferta_despues integer,
  valido boolean
)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_factor numeric := 1 + p_porcentaje / 100;
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  if p_porcentaje is null or p_porcentaje = 0 or p_porcentaje < -90 or p_porcentaje > 500 then
    raise exception 'Porcentaje fuera de rango' using errcode = '22023';
  end if;

  if p_aplicar then
    -- Bloquea las filas para que el cálculo y el cambio usen los mismos precios.
    perform 1 from public.productos p
      where p_categoria is null or p.categoria_id = p_categoria for update;
  end if;

  return query
  with calculo as (
    select p.id, p.nombre, p.precio_minorista as mi, p.precio_mayorista as ma, p.precio_oferta as ofe,
      case when p_minorista then greatest(100, round(p.precio_minorista * v_factor / 100) * 100)::integer
        else p.precio_minorista end as mi2,
      case when p_mayorista then greatest(100, round(p.precio_mayorista * v_factor / 100) * 100)::integer
        else p.precio_mayorista end as ma2,
      case when p_minorista and p.precio_oferta is not null
        then greatest(100, round(p.precio_oferta * v_factor / 100) * 100)::integer
        else p.precio_oferta end as ofe2
    from public.productos p
    where p_categoria is null or p.categoria_id = p_categoria
  )
  select c.id, c.nombre, c.mi, c.mi2, c.ma, c.ma2, c.ofe, c.ofe2,
    c.ma2 <= c.mi2 and (c.ofe2 is null or c.ofe2 < c.mi2)
  from calculo c order by c.nombre;

  if p_aplicar then
    -- Las reglas de la tabla rechazan todo el cambio si algún precio queda mal.
    update public.productos p set
      precio_minorista = case when p_minorista
        then greatest(100, round(p.precio_minorista * v_factor / 100) * 100)::integer else p.precio_minorista end,
      precio_mayorista = case when p_mayorista
        then greatest(100, round(p.precio_mayorista * v_factor / 100) * 100)::integer else p.precio_mayorista end,
      precio_oferta = case when p_minorista and p.precio_oferta is not null
        then greatest(100, round(p.precio_oferta * v_factor / 100) * 100)::integer else p.precio_oferta end
    where p_categoria is null or p.categoria_id = p_categoria;
  end if;
end;
$$;

revoke all on function public.guardar_producto(uuid, jsonb) from public, anon;
revoke all on function public.ajustar_precios(numeric, uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.guardar_producto(uuid, jsonb) to authenticated;
grant execute on function public.ajustar_precios(numeric, uuid, boolean, boolean, boolean) to authenticated;
