-- Modelo de datos base de la tienda.
-- Los importes se guardan en pesos enteros, sin centavos.

create schema if not exists privado;

-- Administradoras ----------------------------------------------------------

create table public.administradoras (
  user_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

-- "security definer" para que las políticas puedan consultarla sin depender
-- de los permisos de quien hace el pedido.
create function privado.es_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.administradoras a where a.user_id = (select auth.uid())
  );
$$;

create function privado.marcar_actualizado() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

-- Catálogo -----------------------------------------------------------------

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  slug text not null unique,
  orden integer not null default 0
);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  categoria_id uuid references public.categorias (id) on delete restrict,
  nombre text not null check (length(trim(nombre)) > 0),
  slug text not null unique,
  descripcion text not null default '',
  precio_minorista integer not null check (precio_minorista > 0),
  precio_mayorista integer not null check (precio_mayorista > 0),
  -- La oferta se aplica solo al precio minorista.
  precio_oferta integer check (precio_oferta > 0),
  visible boolean not null default false,
  destacado boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint mayorista_no_supera_minorista check (precio_mayorista <= precio_minorista),
  constraint oferta_menor_al_minorista check (precio_oferta < precio_minorista)
);

create index productos_categoria_idx on public.productos (categoria_id);

create trigger productos_actualizado before update on public.productos
  for each row execute function privado.marcar_actualizado();

-- Combinaciones de talle y color. Por ahora no se manejan cantidades:
-- "disponible" se marca a mano.
create table public.variantes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  talle text not null check (length(trim(talle)) > 0),
  color text not null check (length(trim(color)) > 0),
  color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  disponible boolean not null default true,
  orden integer not null default 0,
  unique (producto_id, talle, color)
);

create table public.producto_medios (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  tipo text not null check (tipo in ('foto', 'video')),
  cloudinary_id text not null,
  descripcion text not null default '',
  orden integer not null default 0
);

create index producto_medios_producto_idx on public.producto_medios (producto_id, orden);

-- Pedidos ------------------------------------------------------------------

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity (start with 1001) unique,
  estado text not null default 'esperando_pago'
    check (estado in ('esperando_pago', 'pagado', 'enviado', 'entregado', 'cancelado')),
  medio_pago text not null check (medio_pago in ('mercado_pago', 'transferencia')),
  lista_precios text not null check (lista_precios in ('minorista', 'mayorista')),
  cliente_nombre text not null,
  cliente_celular text not null,
  cliente_email text not null,
  total integer not null check (total >= 0),
  numero_seguimiento text,
  mercado_pago_id text unique,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index pedidos_estado_idx on public.pedidos (estado, creado_en desc);

create trigger pedidos_actualizado before update on public.pedidos
  for each row execute function privado.marcar_actualizado();

-- Copia nombre, talle, color y precio para que el pedido no cambie si después
-- se edita o se borra el producto.
create table public.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  producto_id uuid references public.productos (id) on delete set null,
  variante_id uuid references public.variantes (id) on delete set null,
  producto_nombre text not null,
  talle text not null,
  color text not null,
  precio_unitario integer not null check (precio_unitario >= 0),
  cantidad integer not null check (cantidad > 0)
);

create index pedido_items_pedido_idx on public.pedido_items (pedido_id);
create index pedido_items_producto_idx on public.pedido_items (producto_id);
create index pedido_items_variante_idx on public.pedido_items (variante_id);

-- Seguridad ----------------------------------------------------------------
-- Se parte de cero permisos y se habilita solo lo necesario.

alter table public.administradoras enable row level security;
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.variantes enable row level security;
alter table public.producto_medios enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;

revoke all on public.administradoras, public.categorias, public.productos,
  public.variantes, public.producto_medios, public.pedidos, public.pedido_items
  from anon, authenticated;

revoke all on function privado.es_admin() from public;
grant usage on schema privado to authenticated;
grant execute on function privado.es_admin() to authenticated;

grant select on public.categorias, public.productos, public.variantes,
  public.producto_medios to anon, authenticated;
grant insert, update, delete on public.categorias, public.productos,
  public.variantes, public.producto_medios to authenticated;
grant select on public.administradoras to authenticated;
-- Los pedidos los crea el servidor de la tienda (fase 4), nunca el navegador.
grant select, update on public.pedidos to authenticated;
grant select on public.pedido_items to authenticated;

grant select, insert, update, delete on public.administradoras,
  public.categorias, public.productos, public.variantes, public.producto_medios,
  public.pedidos, public.pedido_items to service_role;

create policy "Cada usuaria ve su propio permiso" on public.administradoras
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Categorías públicas" on public.categorias
  for select to anon, authenticated using (true);
create policy "Productos visibles públicos" on public.productos
  for select to anon, authenticated using (visible);
create policy "Variantes de productos visibles" on public.variantes
  for select to anon, authenticated using (
    exists (select 1 from public.productos p where p.id = producto_id and p.visible)
  );
create policy "Medios de productos visibles" on public.producto_medios
  for select to anon, authenticated using (
    exists (select 1 from public.productos p where p.id = producto_id and p.visible)
  );

create policy "Admin gestiona categorías" on public.categorias
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "Admin gestiona productos" on public.productos
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "Admin gestiona variantes" on public.variantes
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "Admin gestiona medios" on public.producto_medios
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "Admin ve pedidos" on public.pedidos
  for select to authenticated using ((select privado.es_admin()));
create policy "Admin actualiza pedidos" on public.pedidos
  for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "Admin ve prendas de pedidos" on public.pedido_items
  for select to authenticated using ((select privado.es_admin()));
