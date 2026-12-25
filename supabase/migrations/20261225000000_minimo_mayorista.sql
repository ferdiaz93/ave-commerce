-- Desde cuántas prendas de un mismo producto se aplica el precio por mayor.
alter table public.productos
  add column minimo_mayorista integer not null default 6
  constraint minimo_mayorista_valido check (minimo_mayorista between 2 and 1000);

-- Igual que antes, y además guarda el mínimo por mayor y si está destacado.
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
       minimo_mayorista, destacado)
    values (
      (p_datos ->> 'categoria_id')::uuid, p_datos ->> 'nombre', v_slug, p_datos ->> 'descripcion',
      (p_datos ->> 'precio_minorista')::integer, (p_datos ->> 'precio_mayorista')::integer,
      (p_datos ->> 'precio_oferta')::integer, (p_datos ->> 'visible')::boolean,
      coalesce((p_datos ->> 'minimo_mayorista')::integer, 6), coalesce((p_datos ->> 'destacado')::boolean, false)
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
      destacado = coalesce((p_datos ->> 'destacado')::boolean, destacado)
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
