-- =============================================================================
-- MercApp · 98 · Pruebas de RLS con usuarios reales (semana 3)
-- Pegar completo en Supabase → SQL Editor y ejecutar.
--
-- NO deja cambios: el bloque siempre termina en "raise exception", que revierte
-- todo. Por eso el Editor lo muestra como ERROR: es lo esperado.
-- El resultado es el texto que empieza con RESULTADO_REVERTIDO.
-- Solo reporta códigos y conteos, sin datos personales.
--
-- Requiere 1 usuario con hogar y otros 2 perfiles fuera de ese hogar.
-- El usuario B crea un hogar propio dentro de la transacción (también se revierte).
--
-- Esperado:
--   C1 ajenos=0 / ajenas=0 y propios=1 (C1 B: ajenas=0 propias=1)
--   C2 tienda ajena y autoagregarse=42501; precio ajeno=42501 o error de trigger
--   C3 todos en 0
--   C4 rechazados con P0001 y su mensaje
--   C5 categorias leidas=12; escribir categoria=42501
--   C6 anon: 42501 en todo
--   C7 ok
--   C8 no miembro: P0001 en ambos RPC; ve tiendas=0
-- =============================================================================

do $$
declare
  a uuid; b uuid; c uuid; h1 uuid; h2 uuid;
  t1 uuid; t2 uuid; g1 uuid; g2 uuid; p1 uuid; p2 uuid;
  n int; n2 int; res text := ''; st text; ms text; cod text; tb text;
begin
  select usuario_id, hogar_id into a, h1 from public.hogar_miembros order by unido_en limit 1;
  -- B y C: perfiles que no pertenecen al hogar de A. B crea su propio hogar más abajo.
  select id into b from public.perfiles
   where id <> a and id not in (select usuario_id from public.hogar_miembros where hogar_id = h1)
   order by id limit 1;
  select id into c from public.perfiles
   where id <> a and id <> b and id not in (select usuario_id from public.hogar_miembros where hogar_id = h1)
   order by id limit 1;
  if a is null or b is null or c is null then raise exception 'SIN_DATOS'; end if;

  -- Filas de prueba como usuario A
  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);
  insert into public.tiendas(hogar_id,nombre) values (h1,'prueba-a') returning id into t1;
  insert into public.grupos_equivalencia(hogar_id,nombre,tipo_medida) values (h1,'prueba-a','peso') returning id into g1;
  insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (h1,g1,'prueba-a',1,'kg') returning id into p1;
  insert into public.precios(producto_id,tienda_id,valor,origen) values (p1,t1,1000,'manual');
  res := res || 'C7 insert precio sin Vault A=ok; ';

  -- Filas de prueba como usuario B
  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);
  h2 := public.crear_hogar('prueba-b');
  insert into public.tiendas(hogar_id,nombre) values (h2,'prueba-b') returning id into t2;
  insert into public.grupos_equivalencia(hogar_id,nombre,tipo_medida) values (h2,'prueba-b','peso') returning id into g2;
  insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (h2,g2,'prueba-b',1,'kg') returning id into p2;
  insert into public.precios(producto_id,tienda_id,valor,origen) values (p2,t2,2000,'manual');
  select count(*) into n from public.tiendas where hogar_id = h1;
  select count(*) into n2 from public.tiendas where hogar_id = h2;
  res := res || format('C1 B ve tiendas ajenas=%s propias=%s; ', n, n2);

  -- Volver a A
  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);

  select count(*) into n from public.tiendas where hogar_id = h2;
  select count(*) into n2 from public.tiendas where hogar_id = h1;
  res := res || format('C1 tiendas ajenas=%s propias=%s; ', n, n2);
  select count(*) into n from public.productos where hogar_id = h2;
  select count(*) into n2 from public.productos where hogar_id = h1;
  res := res || format('C1 productos ajenos=%s propios=%s; ', n, n2);
  select count(*) into n from public.precios where tienda_id = t2;
  select count(*) into n2 from public.precios where tienda_id = t1;
  res := res || format('C1 precios ajenos=%s propios=%s; ', n, n2);
  select count(*) into n from public.v_precio_actual where hogar_id = h2;
  select count(*) into n2 from public.v_precio_actual where hogar_id = h1;
  res := res || format('C1 v_precio_actual ajenos=%s propios=%s; ', n, n2);
  select count(*) into n from public.hogares where id = h2;
  res := res || format('C1 hogar ajeno visible=%s; ', n);
  select count(*) into n from public.hogar_miembros where hogar_id = h2;
  res := res || format('C1 miembros ajenos visibles=%s; ', n);
  select count(*) into n from public.invitaciones where hogar_id = h2;
  res := res || format('C1 invitaciones ajenas visibles=%s; ', n);

  -- C2 insertar en hogar ajeno
  begin
    insert into public.tiendas(hogar_id,nombre) values (h2,'intruso');
    res := res || 'C2 tienda ajena=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate;
    res := res || format('C2 tienda ajena=%s; ', cod);
  end;
  begin
    insert into public.precios(producto_id,tienda_id,valor,origen) values (p2,t2,1,'manual');
    res := res || 'C2 precio ajeno=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C2 precio ajeno=%s (%s); ', cod, ms);
  end;
  begin
    insert into public.hogar_miembros(hogar_id,usuario_id) values (h2,a);
    res := res || 'C2 autoagregarse a hogar=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate;
    res := res || format('C2 autoagregarse=%s; ', cod);
  end;

  -- C3 update y delete ajenos
  update public.tiendas set nombre = 'hackeado' where id = t2;
  get diagnostics n = row_count;
  delete from public.tiendas where id = t2;
  get diagnostics n2 = row_count;
  res := res || format('C3 tienda ajena update=%s delete=%s; ', n, n2);
  update public.productos set nombre = 'hackeado' where id = p2;
  get diagnostics n = row_count;
  delete from public.productos where id = p2;
  get diagnostics n2 = row_count;
  res := res || format('C3 producto ajeno update=%s delete=%s; ', n, n2);
  delete from public.precios where tienda_id = t2;
  get diagnostics n = row_count;
  res := res || format('C3 precio ajeno delete=%s; ', n);
  update public.perfiles set nombre = 'hackeado' where id = b;
  get diagnostics n = row_count;
  res := res || format('C3 perfil ajeno update=%s; ', n);

  -- C4 triggers de hogares mezclados
  begin
    insert into public.precios(producto_id,tienda_id,valor,origen) values (p1,t2,1,'manual');
    res := res || 'C4 precio con tienda ajena=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C4 precio con tienda ajena=%s (%s); ', cod, ms);
  end;
  begin
    insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (h1,g2,'mezcla',1,'kg');
    res := res || 'C4 producto con grupo ajeno=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C4 producto con grupo ajeno=%s (%s); ', cod, ms);
  end;
  begin
    insert into public.productos(hogar_id,grupo_id,nombre,cantidad,unidad) values (h1,g1,'unidad-mala',1,'ml');
    res := res || 'C4 unidad incompatible=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C4 unidad incompatible=%s (%s); ', cod, ms);
  end;

  -- C5 categorias
  select count(*) into n from public.categorias;
  res := res || format('C5 categorias leidas=%s; ', n);
  begin
    insert into public.categorias(nombre) values ('intrusa');
    res := res || 'C5 escribir categoria=INSERTO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate;
    res := res || format('C5 escribir categoria=%s; ', cod);
  end;

  -- C8 RPC como no miembro C
  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);
  begin
    perform public.generar_invitacion(h1);
    res := res || 'C8 no miembro genera invitacion=GENERO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C8 no miembro genera invitacion=%s (%s); ', cod, ms);
  end;
  begin
    perform public.unirse_hogar('ZZZZZZ');
    res := res || 'C8 codigo invalido=UNIO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, ms = message_text;
    res := res || format('C8 codigo invalido=%s (%s); ', cod, ms);
  end;
  select count(*) into n from public.tiendas where hogar_id in (h1,h2);
  res := res || format('C8 no miembro ve tiendas=%s; ', n);

  -- C6 anon
  perform set_config('role','none',true);
  perform set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
  perform set_config('role','anon',true);
  foreach tb in array array['hogares','perfiles','hogar_miembros','invitaciones','tiendas','productos','precios','grupos_equivalencia','listas','v_precio_actual'] loop
    begin
      execute format('select count(*) from public.%I', tb) into n;
      res := res || format('C6 anon %s=filas %s; ', tb, n);
    exception when others then
      get stacked diagnostics cod = returned_sqlstate;
      res := res || format('C6 anon %s=%s; ', tb, cod);
    end;
  end loop;
  begin
    perform public.crear_hogar('anon');
    res := res || 'C6 anon crear_hogar=CREO; ';
  exception when others then
    get stacked diagnostics cod = returned_sqlstate;
    res := res || format('C6 anon crear_hogar=%s; ', cod);
  end;

  perform set_config('role','none',true);
  raise exception 'RESULTADO_REVERTIDO %', res;
end $$;
