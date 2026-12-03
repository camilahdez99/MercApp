-- =============================================================================
-- MercApp · Límites de datos (semana 8, pruebas de robustez)
-- La base rechaza por sí misma textos vacíos, demasiado largos o con caracteres
-- de control, y números fuera de rango, aunque alguien salte la app y llame la
-- API directo. Los límites coinciden con LIMITES en src/lib/validacion.ts.
-- Error al violarlos: 23514 (check_violation).
-- =============================================================================

-- Texto obligatorio: sin espacios sobrantes vacío, con tope y sin caracteres de control.
create or replace function public.fn_texto_valido(p text, p_max int, p_obligatorio boolean default true)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null then not p_obligatorio
    else char_length(btrim(p)) between (case when p_obligatorio then 1 else 0 end) and p_max
         and p !~ '[[:cntrl:]]'
  end;
$$;

-- Nombres
alter table public.perfiles            add constraint perfiles_nombre_valido  check (public.fn_texto_valido(nombre, 60));
alter table public.hogares             add constraint hogares_nombre_valido   check (public.fn_texto_valido(nombre, 60));
alter table public.tiendas             add constraint tiendas_nombre_valido   check (public.fn_texto_valido(nombre, 80));
alter table public.productos           add constraint productos_nombre_valido check (public.fn_texto_valido(nombre, 120));
alter table public.grupos_equivalencia add constraint grupos_nombre_valido    check (public.fn_texto_valido(nombre, 80));
alter table public.listas              add constraint listas_nombre_valido    check (public.fn_texto_valido(nombre, 80));
alter table public.categorias          add constraint categorias_nombre_valido check (public.fn_texto_valido(nombre, 60));

-- Textos opcionales
alter table public.tiendas     add constraint tiendas_direccion_valida   check (public.fn_texto_valido(direccion, 200, false));
alter table public.productos   add constraint productos_marca_valida     check (public.fn_texto_valido(marca, 60, false));
alter table public.productos   add constraint productos_codigo_barras_valido check (codigo_barras is null or codigo_barras ~ '^[0-9]{8,14}$');
alter table public.promociones add constraint promociones_descripcion_valida check (public.fn_texto_valido(descripcion, 200, false));
alter table public.notificaciones add constraint notificaciones_mensaje_valido check (char_length(mensaje) between 1 and 500);
alter table public.precios     add constraint precios_foto_path_valido   check (foto_path is null or char_length(foto_path) <= 300);
alter table public.perfiles    add constraint perfiles_push_token_valido check (push_token is null or char_length(push_token) <= 255);

-- Números: topes razonables para un mercado en pesos colombianos
alter table public.precios       add constraint precios_valor_tope            check (valor <= 100000000);
alter table public.productos     add constraint productos_cantidad_tope       check (cantidad <= 100000);
alter table public.lista_items   add constraint lista_items_cantidad_tope     check (cantidad <= 10000);
alter table public.lista_items   add constraint lista_items_unidades_tope     check (unidades_a_comprar <= 999);
alter table public.lista_items   add constraint lista_items_precio_estimado_tope check (precio_estimado <= 100000000);
alter table public.compra_items  add constraint compra_items_precio_tope      check (precio_unitario <= 100000000);
alter table public.compra_items  add constraint compra_items_unidades_tope    check (unidades <= 999);
alter table public.hogares       add constraint hogares_presupuesto_tope      check (presupuesto_mensual <= 1000000000);
alter table public.alertas_config add constraint alertas_umbral_tope          check (umbral_pct <= 100);
alter table public.promociones   add constraint promociones_valor_tope        check (valor is null or valor <= 100000000);
alter table public.promociones   add constraint promociones_cantidad_tope     check (cantidad_requerida is null or cantidad_requerida <= 999);
