-- Cuánto se le devolvió al cliente por Mercado Pago, en pesos.
alter table public.pedidos
  add column devuelto integer not null default 0 check (devuelto >= 0),
  add constraint seguimiento_corto check (length(numero_seguimiento) <= 100);

-- Desde el panel se cambia el estado y el seguimiento, nunca el total ni los datos del cliente.
revoke update on public.pedidos from authenticated;
grant update (estado, pagado_en, numero_seguimiento) on public.pedidos to authenticated;

-- Configuración: una sola fila --------------------------------------------

create table public.configuracion (
  id boolean primary key default true check (id),
  -- Vacío (null) hasta que se guarda por primera vez desde el panel. Un texto
  -- vacío significa que no se aceptan transferencias.
  transferencia_alias text check (length(transferencia_alias) <= 60),
  transferencia_titular text check (length(transferencia_titular) <= 100),
  banner_titulo text not null default 'Ropa cómoda para salir como estás'
    check (length(trim(banner_titulo)) between 1 and 80),
  banner_foto text
);
insert into public.configuracion default values;

alter table public.configuracion enable row level security;
revoke all on public.configuracion from anon, authenticated;
-- Lo público es solo el banner: el alias lo entrega el servidor al comprar.
grant select (id, banner_titulo, banner_foto) on public.configuracion to anon;
grant select, update on public.configuracion to authenticated;
grant select on public.configuracion to service_role;

create policy "Banner público" on public.configuracion
  for select to anon using (true);
create policy "Admin ve la configuración" on public.configuracion
  for select to authenticated using ((select privado.es_admin()));
create policy "Admin cambia la configuración" on public.configuracion
  for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- Resumen del panel --------------------------------------------------------

-- Respeta los permisos de quien la llama: sin ser administradora da todo en cero.
create function public.resumen_pedidos()
returns table (ventas bigint, vendidos bigint, para_entregar bigint, transferencias bigint)
language sql stable security invoker set search_path = ''
as $$
  with mes as (
    select date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')
      at time zone 'America/Argentina/Buenos_Aires' as desde
  )
  select
    coalesce(sum(p.total - least(p.devuelto, p.total))
      filter (where p.pagado_en >= mes.desde and p.estado <> 'cancelado'), 0)::bigint,
    count(*) filter (where p.pagado_en >= mes.desde and p.estado <> 'cancelado' and p.devuelto < p.total),
    count(*) filter (where p.estado = 'pagado'),
    count(*) filter (where p.estado = 'esperando_pago' and p.medio_pago = 'transferencia')
  from public.pedidos p, mes;
$$;
revoke all on function public.resumen_pedidos() from public, anon;
grant execute on function public.resumen_pedidos() to authenticated;
