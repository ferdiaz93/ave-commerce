-- Datos de ejemplo del diseño. No usar en la tienda real.
insert into public.categorias (nombre, slug, orden) values
  ('Remeras', 'remeras', 1), ('Buzos', 'buzos', 2),
  ('Pantalones', 'pantalones', 3), ('Vestidos', 'vestidos', 4);

insert into public.productos
  (categoria_id, nombre, slug, precio_minorista, precio_mayorista, precio_oferta, visible, destacado)
select c.id, d.nombre, d.slug, d.minorista, d.mayorista, d.oferta, d.visible, d.destacado
from (values
  ('buzos', 'Buzo Zorzal', 'buzo-zorzal', 38900, 27200, null::integer, true, true),
  ('buzos', 'Buzo Carancho', 'buzo-carancho', 36000, 25200, null, false, false),
  ('remeras', 'Remera Calandria', 'remera-calandria', 22900, 13200, 18900, true, true),
  ('pantalones', 'Pantalón Hornero', 'pantalon-hornero', 42500, 29800, null, true, true),
  ('vestidos', 'Vestido Tijereta', 'vestido-tijereta', 45900, 32100, null, true, true)
) as d (categoria, nombre, slug, minorista, mayorista, oferta, visible, destacado)
join public.categorias c on c.slug = d.categoria;

insert into public.variantes (producto_id, talle, color, color_hex, orden, disponible)
select p.id, t.talle, c.color, c.hex, t.orden, not (t.talle = 'XL' and c.color = 'Amarillo')
from public.productos p
cross join (values ('S', 1), ('M', 2), ('L', 3), ('XL', 4)) as t (talle, orden)
cross join (values ('Amarillo', '#F8CF2C'), ('Azul', '#1B2A41')) as c (color, hex);
