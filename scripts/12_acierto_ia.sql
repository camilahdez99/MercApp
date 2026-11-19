-- Semana 6: acierto de la lectura de etiquetas con IA.
-- Compara lo que leyó Gemini (precios.lectura_ia) con lo que el usuario confirmó al guardar.
-- Correr en el SQL Editor después de registrar ≥20 precios con foto. Solo lectura.

with fotos as (
  select p.id,
         p.valor,
         p.lectura_ia,
         pr.nombre  as producto,
         pr.marca   as marca,
         pr.cantidad,
         pr.unidad,
         t.nombre   as tienda
  from public.precios p
  join public.productos pr on pr.id = p.producto_id
  join public.tiendas t on t.id = p.tienda_id
  where p.origen = 'foto' and p.lectura_ia is not null
),
campos as (
  select id,
         (lectura_ia->>'precio')::numeric = valor                                   as precio_ok,
         extensions.similarity(public.texto_comparable(lectura_ia->>'nombre'),
                               public.texto_comparable(producto)) >= 0.5           as nombre_ok,
         public.texto_comparable(lectura_ia->>'marca') = public.texto_comparable(marca) as marca_ok,
         (lectura_ia->>'cantidad')::numeric = cantidad
           and lectura_ia->>'unidad' = unidad                                       as presentacion_ok,
         lectura_ia->>'tienda_detectada' is not null
           and extensions.word_similarity(public.texto_comparable(lectura_ia->>'tienda_detectada'),
                                          public.texto_comparable(tienda)) >= 0.5   as tienda_ok
  from fotos
)
select count(*)                                                        as fotos,
       round(100.0 * count(*) filter (where precio_ok) / nullif(count(*), 0), 1)       as pct_precio,
       round(100.0 * count(*) filter (where nombre_ok) / nullif(count(*), 0), 1)       as pct_nombre,
       round(100.0 * count(*) filter (where marca_ok) / nullif(count(*), 0), 1)        as pct_marca,
       round(100.0 * count(*) filter (where presentacion_ok) / nullif(count(*), 0), 1) as pct_presentacion,
       round(100.0 * count(*) filter (where tienda_ok) / nullif(count(*), 0), 1)       as pct_tienda,
       round(100.0 * count(*) filter (where precio_ok and nombre_ok and presentacion_ok)
             / nullif(count(*), 0), 1)                                 as pct_completo
from campos;
