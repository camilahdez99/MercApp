-- Semana 7 (M2): alertas generadas en la base de datos, sin Edge Function.
-- Decisión 2026-11-19: las alertas van dentro de la app (tabla notificaciones +
-- Realtime); las push esperan al APK (semana 8). Por eso se reemplaza la llamada
-- HTTP con pg_net + Vault de scripts/10 por inserts directos.
--
-- Reglas (docs/BACKEND_SCHEMA §7, PRD §8):
--   * Destinatarios: todos los miembros del hogar dueño del producto o la tienda.
--   * Configuración: alertas_config por usuario y tipo. Sin fila = activa, umbral 10 %.
--   * Un precio nuevo genera como mucho UNA alerta por persona, la de mayor
--     prioridad que tenga activa: precio_minimo > mas_barato_otra_tienda >
--     bajada / subida_fuerte.
--   * Solo cuentan los precios que pasan a ser el actual (no los registrados con
--     una fecha anterior al último) y las tiendas activas.
--   * Registrar una alerta nunca hace fallar el insert del precio o la promoción.
-- Las fechas "de hoy" se toman en hora de Colombia (America/Bogota).

-- 1) Utilidades de texto -------------------------------------------------------

create or replace function public.fn_formato_pesos(p numeric)
returns text
language sql
immutable
set search_path = public
as $$
  select '$' || replace(to_char(round(p), 'FM999,999,999,990'), ',', '.');
$$;

create or replace function public.fn_nombre_producto(p_producto uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select pr.nombre
         || coalesce(' ' || nullif(btrim(pr.marca), ''), '')
         || ' ' || case when pr.cantidad = trunc(pr.cantidad) then trunc(pr.cantidad)::text
                        else rtrim(rtrim(pr.cantidad::text, '0'), '.') end
         || ' ' || pr.unidad
  from public.productos pr
  where pr.id = p_producto;
$$;

create or replace function public.fn_hoy_bogota()
returns date
language sql
stable
set search_path = public
as $$
  select (now() at time zone 'America/Bogota')::date;
$$;

-- 2) Destinatarios de una alerta -------------------------------------------------
-- Miembros del hogar con el tipo activo y su umbral (por defecto 10 %).
create or replace function public.fn_destinatarios_alerta(p_hogar uuid, p_tipo text)
returns table (usuario_id uuid, umbral_pct numeric)
language sql
stable
security definer
set search_path = public
as $$
  select m.usuario_id, coalesce(ac.umbral_pct, 10)
  from public.hogar_miembros m
  left join public.alertas_config ac
         on ac.usuario_id = m.usuario_id and ac.tipo = p_tipo
  where m.hogar_id = p_hogar
    and coalesce(ac.activa, true);
$$;

-- 3) Precio nuevo -> alertas de precio ------------------------------------------
create or replace function public.fn_revisar_alertas()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hogar        uuid;
  v_tienda       text;
  v_tienda_activa boolean;
  v_producto     text;
  v_anterior     numeric;   -- último precio distinto en esta tienda
  v_min_hist     numeric;   -- mínimo histórico del producto en tiendas activas
  v_otra_min     numeric;   -- precio actual más bajo en otra tienda activa
  v_otra_tienda  text;
  v_var          numeric;   -- variación % frente al anterior
  r              record;
  v_tipo         text;
  v_mensaje      text;
begin
  select t.hogar_id, t.nombre, t.activa into v_hogar, v_tienda, v_tienda_activa
  from public.tiendas t where t.id = new.tienda_id;

  if not coalesce(v_tienda_activa, false) then
    return new;
  end if;

  -- Si ya hay un precio más reciente en esta tienda, este no es el actual.
  if exists (select 1 from public.precios p
             where p.producto_id = new.producto_id and p.tienda_id = new.tienda_id
               and p.id <> new.id and p.fecha > new.fecha) then
    return new;
  end if;

  v_producto := public.fn_nombre_producto(new.producto_id);

  select p.valor into v_anterior
  from public.precios p
  where p.producto_id = new.producto_id and p.tienda_id = new.tienda_id
    and p.id <> new.id and p.fecha <= new.fecha and p.valor <> new.valor
  order by p.fecha desc
  limit 1;

  -- Si el último precio era igual al nuevo, no hay cambio que avisar.
  if exists (select 1 from (
               select p.valor from public.precios p
               where p.producto_id = new.producto_id and p.tienda_id = new.tienda_id
                 and p.id <> new.id and p.fecha <= new.fecha
               order by p.fecha desc limit 1) u
             where u.valor = new.valor) then
    return new;
  end if;

  select min(p.valor) into v_min_hist
  from public.precios p
  join public.tiendas t on t.id = p.tienda_id and t.activa
  where p.producto_id = new.producto_id and p.id <> new.id;

  select a.valor, t.nombre into v_otra_min, v_otra_tienda
  from public.v_precio_actual a
  join public.tiendas t on t.id = a.tienda_id and t.activa
  where a.producto_id = new.producto_id and a.tienda_id <> new.tienda_id
  order by a.valor, t.nombre
  limit 1;

  v_var := case when v_anterior is not null
                then (new.valor - v_anterior) / v_anterior * 100 end;

  for r in
    select m.usuario_id,
           coalesce(c_min.activa, true)  as min_on,
           coalesce(c_otra.activa, true) as otra_on,
           coalesce(c_baj.activa, true)  as baj_on,
           coalesce(c_baj.umbral_pct, 10) as baj_umbral,
           coalesce(c_sub.activa, true)  as sub_on,
           coalesce(c_sub.umbral_pct, 10) as sub_umbral
    from public.hogar_miembros m
    left join public.alertas_config c_min  on c_min.usuario_id  = m.usuario_id and c_min.tipo  = 'precio_minimo'
    left join public.alertas_config c_otra on c_otra.usuario_id = m.usuario_id and c_otra.tipo = 'mas_barato_otra_tienda'
    left join public.alertas_config c_baj  on c_baj.usuario_id  = m.usuario_id and c_baj.tipo  = 'bajada'
    left join public.alertas_config c_sub  on c_sub.usuario_id  = m.usuario_id and c_sub.tipo  = 'subida_fuerte'
    where m.hogar_id = v_hogar
  loop
    v_tipo := null;

    if r.min_on and v_min_hist is not null and new.valor < v_min_hist then
      v_tipo := 'precio_minimo';
      v_mensaje := format('%s llegó a su precio más bajo: %s en %s (antes %s).',
                          v_producto, fn_formato_pesos(new.valor), v_tienda, fn_formato_pesos(v_min_hist));
    elsif r.otra_on and v_otra_min is not null and new.valor < v_otra_min
          and (v_anterior is null or v_anterior >= v_otra_min) then
      v_tipo := 'mas_barato_otra_tienda';
      v_mensaje := format('%s ahora está más barato en %s: %s (en %s cuesta %s).',
                          v_producto, v_tienda, fn_formato_pesos(new.valor),
                          v_otra_tienda, fn_formato_pesos(v_otra_min));
    elsif r.baj_on and v_var is not null and v_var <= -r.baj_umbral then
      v_tipo := 'bajada';
      v_mensaje := format('%s bajó %s %% en %s: de %s a %s.',
                          v_producto, round(abs(v_var))::text, v_tienda,
                          fn_formato_pesos(v_anterior), fn_formato_pesos(new.valor));
    elsif r.sub_on and v_var is not null and v_var >= r.sub_umbral then
      v_tipo := 'subida_fuerte';
      v_mensaje := format('%s subió %s %% en %s: de %s a %s.',
                          v_producto, round(v_var)::text, v_tienda,
                          fn_formato_pesos(v_anterior), fn_formato_pesos(new.valor));
    end if;

    if v_tipo is not null then
      insert into public.notificaciones (usuario_id, tipo, mensaje, producto_id)
      values (r.usuario_id, v_tipo, v_mensaje, new.producto_id);
    end if;
  end loop;

  return new;
exception when others then
  raise warning 'alertas: no se pudo revisar el precio %: %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists trg_precio_nuevo on public.precios;
create trigger trg_precio_nuevo
after insert on public.precios
for each row execute function public.fn_revisar_alertas();

-- 4) Promoción nueva -> "promo nueva" -------------------------------------------
create or replace function public.fn_texto_promo(p_promo public.promociones)
returns text
language sql
stable
set search_path = public
as $$
  select case p_promo.tipo
           when '2x1'           then '2x1'
           when 'descuento_pct' then trim(to_char(p_promo.valor, 'FM990.##'), '.') || ' % de descuento'
           when 'precio_fijo'   then 'a ' || public.fn_formato_pesos(p_promo.valor)
           when 'n_por_valor'   then p_promo.cantidad_requerida::text || ' por '
                                     || public.fn_formato_pesos(p_promo.valor)
         end;
$$;

create or replace function public.fn_promo_nueva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hogar  uuid;
  v_tienda text;
  v_activa boolean;
begin
  if new.fin < public.fn_hoy_bogota() then
    return new;   -- ya vencida: no se avisa
  end if;

  select t.hogar_id, t.nombre, t.activa into v_hogar, v_tienda, v_activa
  from public.tiendas t where t.id = new.tienda_id;
  if not coalesce(v_activa, false) then
    return new;
  end if;

  insert into public.notificaciones (usuario_id, tipo, mensaje, producto_id, promocion_id)
  select d.usuario_id, 'promo_nueva',
         format('Promo en %s: %s, %s (hasta el %s).',
                v_tienda, public.fn_nombre_producto(new.producto_id),
                public.fn_texto_promo(new), to_char(new.fin, 'DD/MM')),
         new.producto_id, new.id
  from public.fn_destinatarios_alerta(v_hogar, 'promo_nueva') d;

  return new;
exception when others then
  raise warning 'alertas: no se pudo avisar la promoción %: %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists trg_promo_nueva on public.promociones;
create trigger trg_promo_nueva
after insert on public.promociones
for each row execute function public.fn_promo_nueva();

-- 5) Promociones por vencer (pg_cron diario) ------------------------------------
-- Avisa las promociones que vencen mañana (hora Colombia), una sola vez por persona.
create or replace function public.fn_promos_por_vencer()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  insert into public.notificaciones (usuario_id, tipo, mensaje, producto_id, promocion_id)
  select d.usuario_id, 'promo_por_vencer',
         format('La promo de %s en %s (%s) vence mañana.',
                public.fn_nombre_producto(p.producto_id), t.nombre, public.fn_texto_promo(p)),
         p.producto_id, p.id
  from public.promociones p
  join public.tiendas t on t.id = p.tienda_id and t.activa
  cross join lateral public.fn_destinatarios_alerta(t.hogar_id, 'promo_por_vencer') d
  where p.fin = public.fn_hoy_bogota() + 1
    and not exists (select 1 from public.notificaciones n
                    where n.usuario_id = d.usuario_id and n.promocion_id = p.id
                      and n.tipo = 'promo_por_vencer');
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- 13:00 UTC = 8:00 en Colombia. Mismo nombre: reemplaza el job anterior (pg_net).
select cron.schedule(
  'revisar-promos-por-vencer',
  '0 13 * * *',
  $$ select public.fn_promos_por_vencer() $$
);

-- 6) Ya no se usa la llamada HTTP a enviar-alertas (pg_net + Vault) -----------------
drop function if exists public.fn_llamar_enviar_alertas(jsonb);

-- 7) Promociones vigentes con la fecha de Colombia ---------------------------------
create or replace view public.v_promociones_vigentes with (security_invoker = true) as
select * from public.promociones
where public.fn_hoy_bogota() between inicio and fin;

-- 8) Permisos: las funciones internas no se llaman por la API ---------------------
revoke execute on function public.fn_revisar_alertas()                  from public, anon, authenticated;
revoke execute on function public.fn_promo_nueva()                      from public, anon, authenticated;
revoke execute on function public.fn_promos_por_vencer()                from public, anon, authenticated;
revoke execute on function public.fn_destinatarios_alerta(uuid, text)   from public, anon, authenticated;
revoke execute on function public.fn_nombre_producto(uuid)              from public, anon, authenticated;
revoke execute on function public.fn_texto_promo(public.promociones)    from public, anon;
revoke execute on function public.fn_formato_pesos(numeric)             from public, anon;
revoke execute on function public.fn_hoy_bogota()                       from public, anon;
grant  execute on function public.fn_texto_promo(public.promociones)    to authenticated;
grant  execute on function public.fn_formato_pesos(numeric)             to authenticated;
grant  execute on function public.fn_hoy_bogota()                       to authenticated;
