-- =============================================================================
-- MercApp · 97 · Pruebas de robustez de la base (semana 8)
-- Intenta meter datos malos o maliciosos como un usuario real, saltándose la
-- app (como haría alguien que llama la API directo), y revisa que la base los
-- rechace con el código esperado.
--
-- NO deja cambios: el bloque termina en "raise exception", que revierte todo.
-- El SQL Editor lo muestra como ERROR: es lo esperado. El resultado es el texto
-- que empieza con RESULTADO_REVERTIDO: "PASA x/y" y la lista de casos.
--
-- Códigos: 00000 = se aceptó · 23514 = regla CHECK · 22P02/22007 = tipo inválido
--          23502 = falta dato obligatorio · 22023/P0001/P0002 = error de la RPC
-- =============================================================================

do $$
declare
  a uuid; h1 uuid; t1 uuid; g1 uuid; p1 uuid; l1 uuid;
  casos text[][];
  i int; cod text; ms text; res text := ''; pasan int := 0; total int := 0;
  largo81 text := repeat('x', 81);
  largo10k text := repeat('A', 10000);
begin
  -- Usuario A: el primer miembro de un hogar (debe ser admin para el caso de presupuesto)
  select usuario_id, hogar_id into a, h1 from public.hogar_miembros where rol = 'admin' order by unido_en limit 1;
  if a is null then raise exception 'SIN_DATOS'; end if;

  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);

  insert into public.tiendas(hogar_id,nombre) values (h1,'prueba-robustez') returning id into t1;
  insert into public.grupos_equivalencia(hogar_id,nombre,tipo_medida) values (h1,'prueba-robustez','peso') returning id into g1;
  insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (h1,g1,'prueba-robustez',1,'kg') returning id into p1;
  insert into public.listas(hogar_id,nombre) values (h1,'prueba-robustez') returning id into l1;

  -- {código, esperado, sentencia}
  casos := array[
    -- Textos
    ['T01 nombre de tienda vacío',              '23514', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, '')],
    ['T02 nombre de tienda solo espacios',      '23514', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, '     ')],
    ['T03 nombre de tienda de 81 caracteres',   '23514', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, largo81)],
    ['T04 nombre de tienda de 80 (límite)',     '00000', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, repeat('x',80))],
    ['T05 nombre de producto de 10.000',        '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,%L,1,''kg'')', h1, g1, largo10k)],
    ['T06 nombre con salto de línea',           '23514', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, 'Éxito'||chr(10)||'Centro')],
    ['T07 nombre con tabulador',                '23514', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, 'D1'||chr(9))],
    ['T08 tildes, ñ y emoji se aceptan',        '00000', format('insert into public.tiendas(hogar_id,nombre) values (%L, %L)', h1, 'Piña 🍍 Ñandú Ávila')],
    ['T09 inyección SQL se guarda como texto',  '00000', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,%L,1,''kg'')', h1, g1, $x$'; DROP TABLE public.productos; --$x$)],
    ['T10 HTML/script se guarda como texto',    '00000', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,%L,1,''kg'')', h1, g1, '<script>alert(1)</script>')],
    ['T11 dirección de 201 caracteres',         '23514', format('insert into public.tiendas(hogar_id,nombre,direccion) values (%L,%L,%L)', h1, 'ok', repeat('d',201))],
    ['T12 marca de 61 caracteres',              '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad,marca) values (%L,%L,''ok'',1,''kg'',%L)', h1, g1, repeat('m',61))],
    ['T13 código de barras con letras',         '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad,codigo_barras) values (%L,%L,''ok'',1,''kg'',''77A0123456'')', h1, g1)],
    ['T14 código de barras de 13 dígitos',      '00000', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad,codigo_barras) values (%L,%L,''ok'',1,''kg'',''7702001234567'')', h1, g1)],
    ['T15 nombre de perfil de 61 caracteres',   '23514', format('update public.perfiles set nombre = %L where id = %L', repeat('n',61), a)],
    ['T16 nombre de hogar vacío (RPC)',         'P0001', format('select public.crear_hogar(%L)', '  ')],
    ['T17 nombre de lista de 81 caracteres',    '23514', format('insert into public.listas(hogar_id,nombre) values (%L,%L)', h1, largo81)],
    -- Números
    ['T18 precio 0',                            '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,0,''manual'')', p1, t1)],
    ['T19 precio negativo',                     '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,-500,''manual'')', p1, t1)],
    ['T20 precio de 100.000.001',               '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,100000001,''manual'')', p1, t1)],
    ['T21 precio 1e30',                         '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,1e30,''manual'')', p1, t1)],
    ['T22 precio NaN',                          '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,''NaN'',''manual'')', p1, t1)],
    ['T23 precio con letras',                   '22P02', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,''abc'',''manual'')', p1, t1)],
    ['T24 precio normal 4.500',                 '00000', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,4500,''manual'')', p1, t1)],
    ['T25 precio sin valor',                    '23502', format('insert into public.precios(producto_id,tienda_id,origen) values (%L,%L,''manual'')', p1, t1)],
    ['T26 fecha de precio inválida',            '22007', format('insert into public.precios(producto_id,tienda_id,valor,origen,fecha) values (%L,%L,100,''manual'',''ayer-mañana'')', p1, t1)],
    ['T27 origen foto sin foto',                '23514', format('insert into public.precios(producto_id,tienda_id,valor,origen) values (%L,%L,100,''foto'')', p1, t1)],
    ['T28 cantidad de producto 0',              '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''ok'',0,''kg'')', h1, g1)],
    ['T29 unidad inventada',                    'P0001', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''ok'',1,''litros'')', h1, g1)],
    ['T30 cantidad en lista 0',                 '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad) values (%L,%L,0)', l1, g1)],
    ['T31 1.000 unidades a comprar',            '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad,unidades_a_comprar) values (%L,%L,1,1000)', l1, g1)],
    ['T32 estado de ítem inventado',            '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad,estado) values (%L,%L,1,''robado'')', l1, g1)],
    ['T33 presupuesto negativo',                '23514', format('update public.hogares set presupuesto_mensual = -1 where id = %L', h1)],
    ['T34 presupuesto absurdo',                 '23514', format('update public.hogares set presupuesto_mensual = 1e15 where id = %L', h1)],
    ['T35 umbral de alerta 0 %',                '23514', format('insert into public.alertas_config(usuario_id,tipo,umbral_pct) values (%L,''bajada'',0)', a)],
    ['T36 umbral de alerta 500 %',              '23514', format('insert into public.alertas_config(usuario_id,tipo,umbral_pct) values (%L,''bajada'',500)', a)],
    ['T37 tipo de alerta inventado',            '23514', format('insert into public.alertas_config(usuario_id,tipo) values (%L,''hackeo'')', a)],
    ['T38 descuento de 150 %',                  '23514', format('insert into public.promociones(producto_id,tienda_id,tipo,valor,inicio,fin) values (%L,%L,''descuento_pct'',150,current_date,current_date)', p1, t1)],
    ['T39 promo que termina antes de empezar',  '23514', format('insert into public.promociones(producto_id,tienda_id,tipo,inicio,fin) values (%L,%L,''2x1'',current_date,current_date-1)', p1, t1)],
    ['T40 2x1 con valor',                       '23514', format('insert into public.promociones(producto_id,tienda_id,tipo,valor,inicio,fin) values (%L,%L,''2x1'',1000,current_date,current_date)', p1, t1)],
    ['T41 descripción de promo de 201',         '23514', format('insert into public.promociones(producto_id,tienda_id,tipo,inicio,fin,descripcion) values (%L,%L,''2x1'',current_date,current_date,%L)', p1, t1, repeat('p',201))],
    -- Identificadores y RPC
    ['T42 id que no es uuid',                   '22P02', 'select * from public.tiendas where id = ''1 OR 1=1'''],
    ['T43 código de invitación con inyección',  'P0001', format('select public.unirse_hogar(%L)', $x$' OR '1'='1$x$)],
    ['T44 terminar compra sin ítems',           '22023', format('select public.terminar_compra(%L, ''[]''::jsonb)', l1)],
    ['T45 terminar compra con ítem basura',     '22023', format('select public.terminar_compra(%L, %L::jsonb)', l1, '[{"x":"<script>"}]')],
    ['T46 terminar compra de lista inexistente','P0002', format('select public.terminar_compra(%L, ''[]''::jsonb)', gen_random_uuid())],
    ['T47 JSON mal formado',                    '22P02', format('select public.terminar_compra(%L, ''{no es json''::jsonb)', l1)],
    ['T48 búsqueda con inyección no rompe',     '00000', format('select * from public.sugerir_productos(%L, %L)', h1, $x$%' OR 1=1; --$x$)],
    -- Cantidades negativas o en cero (ej. leche, cantidad -2)
    ['T49 producto con cantidad -2',            '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''Leche'',-2,''kg'')', h1, g1)],
    ['T50 producto con cantidad NaN',           '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''Leche'',''NaN'',''kg'')', h1, g1)],
    ['T51 cantidad en lista -2',                '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad) values (%L,%L,-2)', l1, g1)],
    ['T52 0 unidades a comprar',                '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad,unidades_a_comprar) values (%L,%L,1,0)', l1, g1)],
    ['T53 -1 unidades a comprar',               '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad,unidades_a_comprar) values (%L,%L,1,-1)', l1, g1)],
    ['T54 cambiar cantidad existente a -2',     '23514', format('update public.productos set cantidad = -2 where id = %L', p1)],
    -- Cantidades de máximo 3 cifras (hasta 999)
    ['T55 producto con cantidad 999 (límite)',  '00000', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''Arroz'',999,''g'')', h1, g1)],
    ['T56 producto con cantidad 1000',          '23514', format('insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (%L,%L,''Arroz'',1000,''g'')', h1, g1)],
    ['T57 cantidad en lista 1000',              '23514', format('insert into public.lista_items(lista_id,grupo_id,cantidad) values (%L,%L,1000)', l1, g1)]
  ];

  for i in 1 .. array_length(casos, 1) loop
    total := total + 1;
    begin
      execute casos[i][3];
      cod := '00000';
    exception when others then
      get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    end;
    if cod = casos[i][2] then
      pasan := pasan + 1;
      res := res || format(E'\nPASA  %s (%s)', casos[i][1], cod);
    else
      res := res || format(E'\nFALLA %s: esperado %s, obtuvo %s', casos[i][1], casos[i][2], cod);
    end if;
  end loop;

  -- La tabla sigue ahí después del intento de inyección
  total := total + 1;
  if to_regclass('public.productos') is not null then
    pasan := pasan + 1;
    res := res || E'\nPASA  T58 la tabla productos sigue existiendo';
  else
    res := res || E'\nFALLA T58 la tabla productos desapareció';
  end if;

  raise exception 'RESULTADO_REVERTIDO PASA %/%:%', pasan, total, res;
end $$;
