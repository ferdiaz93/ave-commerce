-- Un pedido puede mezclar productos por menor y por mayor: la lista de precios
-- pasa del pedido a cada prenda.
alter table public.pedido_items add column lista_precios text
  check (lista_precios in ('minorista', 'mayorista'));
update public.pedido_items i set lista_precios = p.lista_precios
  from public.pedidos p where p.id = i.pedido_id;
alter table public.pedido_items alter column lista_precios set not null;
alter table public.pedidos drop column lista_precios;

alter table public.pedidos
  add column mercado_pago_url text,
  add column pagado_en timestamptz,
  -- Cuándo salió el email con el pedido. Vacío: falta mandarlo.
  add column avisado_en timestamptz;

-- Guarda el pedido con sus prendas de una sola vez. El id lo elige el navegador:
-- si reintenta por un corte de conexión, no se crea dos veces.
create function public.guardar_pedido(p_datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := (p_datos ->> 'id')::uuid;
begin
  insert into public.pedidos (id, medio_pago, cliente_nombre, cliente_celular, cliente_email, total)
  select v_id, p_datos ->> 'medio_pago', p_datos ->> 'cliente_nombre',
    p_datos ->> 'cliente_celular', p_datos ->> 'cliente_email',
    (select sum(n.precio_unitario * n.cantidad)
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

-- Solo el servidor de la tienda, con la clave secreta.
revoke all on function public.guardar_pedido(jsonb) from public, anon, authenticated;
grant execute on function public.guardar_pedido(jsonb) to service_role;
