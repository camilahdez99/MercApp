-- Ajuste de M1 tras la primera prueba real: "ÉXITO" en la etiqueta no encontraba la
-- tienda "exito la central" (similarity 0,15). Ahora se compara sin tildes y en
-- minúscula, también por palabra (word_similarity), y se descartan coincidencias
-- débiles para no sugerir productos que no se parecen.

create or replace function public.texto_comparable(p text)
returns text
language sql
immutable
set search_path = public
as $$
  select translate(lower(coalesce(p, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou');
$$;

create or replace function public.sugerir_productos(p_hogar uuid, p_texto text)
returns table (id uuid, nombre text, similitud real)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with t as (select public.texto_comparable(p_texto) as q),
  c as (
    select p.id, p.nombre,
           greatest(
             similarity(public.texto_comparable(p.nombre), t.q),
             similarity(public.texto_comparable(coalesce(p.marca, '') || ' ' || p.nombre), t.q),
             word_similarity(public.texto_comparable(p.nombre), t.q)
           ) as similitud
    from public.productos p, t
    where p.hogar_id = p_hogar
      and btrim(t.q) <> ''
  )
  select id, nombre, similitud from c
  where similitud >= 0.3
  order by similitud desc, nombre
  limit 5;
$$;

create or replace function public.sugerir_tienda(p_hogar uuid, p_texto text)
returns table (id uuid, nombre text, similitud real)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with t as (select public.texto_comparable(p_texto) as q)
  select s.id, s.nombre,
         greatest(
           similarity(public.texto_comparable(s.nombre), t.q),
           word_similarity(t.q, public.texto_comparable(s.nombre))
         ) as similitud
  from public.tiendas s, t
  where s.hogar_id = p_hogar
    and s.activa
    and btrim(t.q) <> ''
  order by similitud desc, s.nombre
  limit 1;
$$;

revoke all on function public.texto_comparable(text) from public, anon;
grant execute on function public.texto_comparable(text) to authenticated;
