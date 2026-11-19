-- Semana 6: sugerencias por similitud para la lectura de etiquetas (leer-etiqueta).
-- Security invoker: el RLS de productos y tiendas limita a los hogares del usuario.
-- pg_trgm vive en el esquema extensions.

create or replace function public.sugerir_productos(p_hogar uuid, p_texto text)
returns table (id uuid, nombre text, similitud real)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select p.id,
         p.nombre,
         greatest(
           similarity(p.nombre, p_texto),
           similarity(coalesce(p.marca, '') || ' ' || p.nombre, p_texto)
         ) as similitud
  from public.productos p
  where p.hogar_id = p_hogar
    and coalesce(btrim(p_texto), '') <> ''
  order by similitud desc, p.nombre
  limit 5;
$$;

create or replace function public.sugerir_tienda(p_hogar uuid, p_texto text)
returns table (id uuid, nombre text, similitud real)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select t.id, t.nombre, similarity(t.nombre, p_texto) as similitud
  from public.tiendas t
  where t.hogar_id = p_hogar
    and t.activa
    and coalesce(btrim(p_texto), '') <> ''
  order by similitud desc, t.nombre
  limit 1;
$$;

revoke all on function public.sugerir_productos(uuid, text) from public, anon;
revoke all on function public.sugerir_tienda(uuid, text) from public, anon;
grant execute on function public.sugerir_productos(uuid, text) to authenticated;
grant execute on function public.sugerir_tienda(uuid, text) to authenticated;
