-- Un producto puede venderse solo por menor o solo por mayor. El precio vacío
-- significa que no se vende de esa forma.
alter table public.productos
  alter column precio_minorista drop not null,
  alter column precio_mayorista drop not null,
  add constraint algun_precio check (precio_minorista is not null or precio_mayorista is not null),
  add constraint oferta_con_minorista check (precio_oferta is null or precio_minorista is not null);

-- Igual que antes, pero un precio vacío sigue vacío y solo aparecen los
-- productos que tienen alguno de los precios elegidos.
create or replace function public.ajustar_precios(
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

  -- greatest() ignora los vacíos: sin la condición, un precio vacío pasaría a valer 100.
  return query
  with calculo as (
    select p.id, p.nombre, p.precio_minorista as mi, p.precio_mayorista as ma, p.precio_oferta as ofe,
      case when p_minorista and p.precio_minorista is not null
        then greatest(100, round(p.precio_minorista * v_factor / 100) * 100)::integer
        else p.precio_minorista end as mi2,
      case when p_mayorista and p.precio_mayorista is not null
        then greatest(100, round(p.precio_mayorista * v_factor / 100) * 100)::integer
        else p.precio_mayorista end as ma2,
      case when p_minorista and p.precio_oferta is not null
        then greatest(100, round(p.precio_oferta * v_factor / 100) * 100)::integer
        else p.precio_oferta end as ofe2
    from public.productos p
    where (p_categoria is null or p.categoria_id = p_categoria)
      and ((p_minorista and p.precio_minorista is not null) or (p_mayorista and p.precio_mayorista is not null))
  )
  select c.id, c.nombre, c.mi, c.mi2, c.ma, c.ma2, c.ofe, c.ofe2,
    coalesce(c.ma2 <= c.mi2, true) and coalesce(c.ofe2 < c.mi2, true)
  from calculo c order by c.nombre;

  if p_aplicar then
    -- Las reglas de la tabla rechazan todo el cambio si algún precio queda mal.
    update public.productos p set
      precio_minorista = case when p_minorista and p.precio_minorista is not null
        then greatest(100, round(p.precio_minorista * v_factor / 100) * 100)::integer else p.precio_minorista end,
      precio_mayorista = case when p_mayorista and p.precio_mayorista is not null
        then greatest(100, round(p.precio_mayorista * v_factor / 100) * 100)::integer else p.precio_mayorista end,
      precio_oferta = case when p_minorista and p.precio_oferta is not null
        then greatest(100, round(p.precio_oferta * v_factor / 100) * 100)::integer else p.precio_oferta end
    where (p_categoria is null or p.categoria_id = p_categoria)
      and ((p_minorista and p.precio_minorista is not null) or (p_mayorista and p.precio_mayorista is not null));
  end if;
end;
$$;
