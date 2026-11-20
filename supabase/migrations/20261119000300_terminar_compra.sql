-- Semana 7 (M3): "Terminar compra" en una sola transacción (TRD §2.3).
--
-- terminar_compra(p_lista_id, p_items) recibe el resumen que el usuario confirmó:
--   p_items = [{ producto_id, tienda_id, unidades, precio_unitario, subtotal, promocion_id? }]
--   precio_unitario = precio normal del empaque; subtotal = lo pagado (con la promo).
-- Crea una fila en compras por tienda con sus compra_items, calcula el ahorro y
-- cierra la lista. Si algo falla no queda nada a medias.
--
-- Ahorro (PRD §6 D-1): frente a la tienda de referencia del hogar
--   1. la de más compras en los últimos 90 días (tiendas activas);
--   2. sin compras: la favorita activa con precio de más productos de la compra;
--   3. sin ninguna: ahorro 0 (no se inventa una base).
-- Por ítem: precio actual del mismo producto en la referencia × unidades − subtotal,
-- solo si el producto tiene precio en la referencia. Puede ser negativo.
--
-- Security invoker: la RLS de listas, compras y compra_items exige ser miembro.
-- También pasa a hora de Colombia el mes de v_estadisticas_mes.

create or replace function public.terminar_compra(p_lista_id uuid, p_items jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_hogar      uuid;
  v_estado     text;
  v_ref        uuid;
  v_compra     uuid;
  v_tienda     uuid;
  v_n_compras  integer := 0;
  v_total      numeric := 0;
  v_ahorro     numeric := 0;
begin
  if auth.uid() is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;

  -- Bloquea la lista: si dos miembros terminan a la vez, el segundo ve "cerrada".
  select l.hogar_id, l.estado into v_hogar, v_estado
  from public.listas l where l.id = p_lista_id
  for update;

  if v_hogar is null then
    raise exception 'lista_no_encontrada' using errcode = 'P0002';
  end if;
  if v_estado <> 'activa' then
    raise exception 'lista_cerrada' using errcode = 'P0001';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'sin_items' using errcode = '22023';
  end if;

  create temporary table _items on commit drop as
  select (e->>'producto_id')::uuid      as producto_id,
         (e->>'tienda_id')::uuid        as tienda_id,
         (e->>'unidades')::integer      as unidades,
         (e->>'precio_unitario')::numeric as precio_unitario,
         (e->>'subtotal')::numeric      as subtotal,
         nullif(e->>'promocion_id', '')::uuid as promocion_id
  from jsonb_array_elements(p_items) e;

  if exists (select 1 from _items
             where producto_id is null or tienda_id is null
                or unidades is null or unidades <= 0
                or precio_unitario is null or precio_unitario <= 0
                or subtotal is null or subtotal < 0) then
    raise exception 'item_invalido' using errcode = '22023';
  end if;

  -- Tienda de referencia (pasos 1 y 2).
  select c.tienda_id into v_ref
  from public.compras c
  join public.tiendas t on t.id = c.tienda_id and t.activa
  where c.hogar_id = v_hogar and c.fecha >= now() - interval '90 days'
  group by c.tienda_id
  order by count(*) desc, c.tienda_id
  limit 1;

  if v_ref is null then
    select t.id into v_ref
    from public.tiendas t
    where t.hogar_id = v_hogar and t.activa and t.favorita
    order by (select count(distinct i.producto_id) from _items i
              join public.v_precio_actual a
                on a.producto_id = i.producto_id and a.tienda_id = t.id) desc,
             t.id
    limit 1;
  end if;

  -- Una compra por tienda.
  for v_tienda in select distinct tienda_id from _items order by tienda_id loop
    insert into public.compras (hogar_id, lista_id, tienda_id, total, ahorro)
    select v_hogar, p_lista_id, v_tienda,
           sum(i.subtotal),
           coalesce(sum(a.valor * i.unidades - i.subtotal) filter (where a.valor is not null), 0)
    from _items i
    left join public.v_precio_actual a
           on v_ref is not null and a.producto_id = i.producto_id and a.tienda_id = v_ref
    where i.tienda_id = v_tienda
    returning id, total, ahorro into v_compra, v_total, v_ahorro;

    insert into public.compra_items (compra_id, producto_id, unidades, precio_unitario, subtotal, promocion_id)
    select v_compra, i.producto_id, i.unidades, i.precio_unitario, i.subtotal, i.promocion_id
    from _items i
    where i.tienda_id = v_tienda;

    v_n_compras := v_n_compras + 1;
  end loop;

  update public.listas set estado = 'cerrada' where id = p_lista_id;

  return (
    select jsonb_build_object(
      'compras', v_n_compras,
      'total', coalesce(sum(c.total), 0),
      'ahorro', coalesce(sum(c.ahorro), 0),
      'tienda_referencia_id', v_ref)
    from public.compras c
    where c.lista_id = p_lista_id
  );
end;
$$;

revoke all on function public.terminar_compra(uuid, jsonb) from public, anon;
grant execute on function public.terminar_compra(uuid, jsonb) to authenticated;

-- Mes de las estadísticas en hora de Colombia (una compra el 31 a las 9 p. m.
-- no debe contar en el mes siguiente). Cambia el tipo de "mes": se recrea la vista.
drop view if exists public.v_estadisticas_mes;
create view public.v_estadisticas_mes with (security_invoker = true) as
select
  c.hogar_id,
  date_trunc('month', c.fecha at time zone 'America/Bogota')::date as mes,
  sum(c.total)  as gasto_total,
  sum(c.ahorro) as ahorro_total,
  count(*)      as num_compras,
  h.presupuesto_mensual
from public.compras c
join public.hogares h on h.id = c.hogar_id
group by c.hogar_id, date_trunc('month', c.fecha at time zone 'America/Bogota'), h.presupuesto_mensual;

revoke all on public.v_estadisticas_mes from anon;
grant select on public.v_estadisticas_mes to authenticated;
