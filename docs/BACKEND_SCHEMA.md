# Backend Schema — MercApp (Supabase / PostgreSQL)

> Versión 2 (2026-10-15) — diseño de la semana 2. Este documento es el **diseño**;
> la creación real se hace en la semana 3 como migraciones de Supabase CLI
> (`supabase migration new <nombre>`), nunca editando el esquema a mano.
>
> **Actualización (2026-11-06):** este documento se alineó con lo implementado en
> `scripts/01`–`11` y `supabase/migrations/` (4 migraciones). Donde el SQL de abajo
> difiere del diseño original de la versión 2, manda lo implementado; los ajustes
> están listados en los cambios 16 a 23. Los nombres de tablas, columnas y
> restricciones no cambiaron.

La unidad central es el **hogar**: tiendas, catálogo de productos, listas, promociones, precios y compras pertenecen a un hogar. Un usuario puede pertenecer a **varios hogares** y trabaja con uno a la vez (`perfiles.hogar_activo_id`). RLS filtra todo por membresía en `hogar_miembros` mediante la función `es_miembro()`.

## Cambios frente a la versión 1
| # | Cambio | Motivo |
| --- | --- | --- |
| 1 | `productos.hogar_id` + RLS | Catálogo propio por hogar (decisión semana 2); en v1 la tabla tenía RLS sin políticas y nadie podía leerla |
| 2 | Nueva tabla `grupos_equivalencia` con `tipo_medida` | Lista por necesidad genérica, comparación de presentaciones [P12] y sustitución [P11] |
| 3 | `lista_items` apunta a un grupo (necesidad) + resultado del optimizador | Lista por necesidad genérica [P5] |
| 4 | Vistas con `security_invoker = true` | En v1 las vistas se saltaban la RLS y un hogar vería precios de otros |
| 5 | `v_precio_actual` divide también "und" por la cantidad | Decisión semana 2 (huevos x30 → precio por huevo) |
| 6 | `v_historial_resumen`: `anterior` = último precio distinto; agrega `fecha_ultimo_cambio` | Requerido en [P8]; si se registra el mismo precio dos veces la variación no debe quedar en 0 % |
| 7 | `promociones.cantidad_requerida`, `valor` según tipo, checks | "2 unidades por $X" [P7] no se podía guardar con un solo `valor` |
| 8 | Nueva tabla `compra_items` | "Productos más comprados" y "promociones aprovechadas" [P14] |
| 9 | `hogares.presupuesto_mensual` | Presupuesto mensual (decisión semana 2) [P17] |
| 10 | `perfiles.hogar_activo_id` | Varios hogares por usuario |
| 11 | `precios.lectura_ia` y `foto_path` | Medir % de acierto campo por campo; bucket privado (se guarda la ruta, no una URL) |
| 12 | Políticas RLS completas + funciones `crear_hogar`, `generar_invitacion`, `unirse_hogar`, trigger de perfil | En v1 faltaban; sin ellas no se puede crear ni unirse a un hogar |
| 13 | Triggers de consistencia (mismo hogar, unidad compatible con el grupo) | Evitar mezclar datos entre hogares y grupos no comparables |
| 14 | `notificaciones.promocion_id` | La alerta de promo debe abrir la promoción (APP_FLOW §7) |
| 15 | Trigger de alertas sin URL quemada | La URL y la llave se leen de Supabase Vault (se implementa en la semana 7) |
| 16 | Triggers de validación `security definer` + `is distinct from`; validaciones nuevas `fn_validar_lista_item`, `fn_validar_compra_item`, `fn_validar_tienda_hogar` | Con RLS, un registro de otro hogar es invisible para el usuario: la consulta devolvía `NULL` y `NULL <> x` no lanzaba la excepción |
| 17 | `on delete set null` en `lista_items.producto_preferido_id / producto_asignado_id / tienda_asignada_id`; `on delete cascade` en `invitaciones.creado_por` | Antes impedían borrar un producto, una tienda o un usuario |
| 18 | Políticas RLS `to authenticated` y `(select auth.uid())`; permisos de tabla y de ejecución explícitos | Advisors de Supabase (0003, 0028, 0029): `anon` no recibe nada y `auth.uid()` se evalúa una vez por consulta |
| 19 | `crear_hogar` con `trim` y rechazo de nombre vacío; `unirse_hogar` con `upper(trim())` | Nombres con espacios y códigos pegados con espacios o en minúsculas |
| 20 | Índices adicionales, incluidos los de llaves foráneas (scripts 05 y 11) | Advisor 0001 y consultas de `es_miembro()` |
| 21 | Bucket `etiquetas` creado por SQL con límite de 5 MB y tipos MIME de imagen | Script 07 |
| 22 | `fn_llamar_enviar_alertas(jsonb)` como paso intermedio; sin secretos en Vault solo emite `warning` | Registrar un precio nunca falla por culpa de las alertas |
| 23 | `pg_trgm` y `pg_net` en el esquema `extensions`; `pg_net` y `pg_cron` se habilitan en el script 10 | Advisor 0014 |

## 0. Diagrama entidad-relación

```mermaid
erDiagram
    AUTH_USERS ||--|| PERFILES : "extiende"
    PERFILES ||--o{ HOGAR_MIEMBROS : "pertenece"
    HOGARES ||--o{ HOGAR_MIEMBROS : "tiene"
    HOGARES ||--o{ INVITACIONES : "genera"
    HOGARES o|--o{ PERFILES : "hogar activo"
    HOGARES ||--o{ TIENDAS : "registra"
    HOGARES ||--o{ GRUPOS_EQUIVALENCIA : "define"
    HOGARES ||--o{ PRODUCTOS : "cataloga"
    HOGARES ||--o{ LISTAS : "arma"
    HOGARES ||--o{ COMPRAS : "realiza"
    CATEGORIAS ||--o{ GRUPOS_EQUIVALENCIA : "clasifica"
    GRUPOS_EQUIVALENCIA ||--o{ PRODUCTOS : "agrupa"
    PRODUCTOS ||--o{ PRECIOS : "tiene"
    TIENDAS ||--o{ PRECIOS : "registra"
    PRODUCTOS ||--o{ PROMOCIONES : "en"
    TIENDAS ||--o{ PROMOCIONES : "ofrece"
    LISTAS ||--o{ LISTA_ITEMS : "contiene"
    GRUPOS_EQUIVALENCIA ||--o{ LISTA_ITEMS : "necesidad"
    PRODUCTOS o|--o{ LISTA_ITEMS : "asignado / preferido / sustituto"
    TIENDAS o|--o{ LISTA_ITEMS : "asignada"
    LISTAS o|--o{ COMPRAS : "origina"
    TIENDAS o|--o{ COMPRAS : "en"
    COMPRAS ||--o{ COMPRA_ITEMS : "detalla"
    PRODUCTOS ||--o{ COMPRA_ITEMS : "comprado"
    PROMOCIONES o|--o{ COMPRA_ITEMS : "aprovechada"
    PERFILES ||--o{ ALERTAS_CONFIG : "configura"
    PERFILES ||--o{ NOTIFICACIONES : "recibe"

    HOGARES {
        uuid id PK
        text nombre
        numeric presupuesto_mensual
    }
    PERFILES {
        uuid id PK
        text nombre
        text push_token
        uuid hogar_activo_id FK
    }
    HOGAR_MIEMBROS {
        uuid hogar_id PK
        uuid usuario_id PK
        text rol
    }
    TIENDAS {
        uuid id PK
        uuid hogar_id FK
        text nombre
        text tipo
        bool favorita
        bool activa
    }
    GRUPOS_EQUIVALENCIA {
        uuid id PK
        uuid hogar_id FK
        text nombre
        text tipo_medida
    }
    PRODUCTOS {
        uuid id PK
        uuid hogar_id FK
        uuid grupo_id FK
        text nombre
        text marca
        numeric cantidad
        text unidad
    }
    PRECIOS {
        uuid id PK
        uuid producto_id FK
        uuid tienda_id FK
        numeric valor
        timestamptz fecha
        text origen
    }
    PROMOCIONES {
        uuid id PK
        uuid producto_id FK
        uuid tienda_id FK
        text tipo
        numeric valor
        int cantidad_requerida
        date inicio
        date fin
    }
    LISTA_ITEMS {
        uuid id PK
        uuid lista_id FK
        uuid grupo_id FK
        numeric cantidad
        text unidad
        uuid producto_asignado_id FK
        uuid tienda_asignada_id FK
        text estado
    }
    COMPRAS {
        uuid id PK
        uuid hogar_id FK
        uuid tienda_id FK
        numeric total
        numeric ahorro
    }
    COMPRA_ITEMS {
        uuid id PK
        uuid compra_id FK
        uuid producto_id FK
        int unidades
        numeric subtotal
    }
```

## 1. Extensiones

```sql
-- scripts/01_extensiones.sql
create extension if not exists pg_trgm with schema extensions;   -- búsqueda por similitud de nombre

-- scripts/10_alertas_semana7.sql (semana 7): se habilitan ahí, no en el script 01
create extension if not exists pg_net  with schema extensions;   -- llamadas HTTP desde triggers
create extension if not exists pg_cron;                           -- revisión diaria de promos
```

Las funciones de `pg_net` siguen en el esquema `net`; los operadores de `pg_trgm` se referencian como `extensions.gin_trgm_ops`.

## 2. Tablas

```sql
create table hogares (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  presupuesto_mensual numeric check (presupuesto_mensual > 0),  -- null = sin presupuesto
  creado_en timestamptz not null default now()
);

-- Perfiles (extiende auth.users; se crea por trigger al registrarse)
create table perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  push_token text,
  hogar_activo_id uuid references hogares(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table hogar_miembros (
  hogar_id uuid not null references hogares(id) on delete cascade,
  usuario_id uuid not null references perfiles(id) on delete cascade,
  rol text not null default 'miembro' check (rol in ('admin','miembro')),
  unido_en timestamptz not null default now(),
  primary key (hogar_id, usuario_id)
);

create table invitaciones (
  codigo text primary key check (codigo ~ '^[A-Z0-9]{6}$'),
  hogar_id uuid not null references hogares(id) on delete cascade,
  creado_por uuid not null references perfiles(id) on delete cascade,
  expira_en timestamptz not null default now() + interval '7 days'
);

create table tiendas (
  id uuid primary key default gen_random_uuid(),
  hogar_id uuid not null references hogares(id) on delete cascade,
  nombre text not null,
  tipo text not null default 'otro'
    check (tipo in ('supermercado','tienda_barrio','minimercado','descuento','otro')),
  direccion text,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  favorita boolean not null default false,
  activa boolean not null default true,     -- desactivar temporalmente: no entra en comparaciones
  creado_en timestamptz not null default now()
);

-- Lista fija global (semilla), solo lectura para los usuarios
create table categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique
);

-- Agrupa productos intercambiables: "Arroz blanco", "Leche entera", "Huevos AA"
create table grupos_equivalencia (
  id uuid primary key default gen_random_uuid(),
  hogar_id uuid not null references hogares(id) on delete cascade,
  nombre text not null,
  categoria_id uuid references categorias(id),
  tipo_medida text not null check (tipo_medida in ('peso','volumen','unidad')),
  creado_en timestamptz not null default now(),
  unique (hogar_id, nombre)
);

create table productos (
  id uuid primary key default gen_random_uuid(),
  hogar_id uuid not null references hogares(id) on delete cascade,
  grupo_id uuid not null references grupos_equivalencia(id),
  nombre text not null,
  marca text,
  cantidad numeric not null check (cantidad > 0),   -- p. ej. 500, 1, 30
  unidad text not null check (unidad in ('g','kg','ml','l','und')),
  codigo_barras text,
  creado_en timestamptz not null default now()
);

create table precios (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references productos(id) on delete cascade,
  tienda_id uuid not null references tiendas(id) on delete cascade,
  valor numeric not null check (valor > 0),
  fecha timestamptz not null default now(),      -- en foto: fecha de captura
  origen text not null check (origen in ('manual','foto')),
  foto_path text,                                 -- ruta en el bucket privado 'etiquetas'
  lectura_ia jsonb,     -- lo que devolvió la IA: {nombre, marca, cantidad, unidad, precio, precio_unidad_etiqueta, tienda_detectada}
  confianza_ia jsonb,   -- {nombre: 0.9, precio: 0.95, ...}
  registrado_por uuid not null default auth.uid() references perfiles(id),
  check (origen = 'manual' or foto_path is not null)
  -- nunca se actualiza una fila: cada precio nuevo es un insert (historial completo)
);

-- valor según tipo:
--   descuento_pct -> % de descuento (0-100)
--   precio_fijo   -> precio promocional por unidad
--   n_por_valor   -> precio total por 'cantidad_requerida' unidades ("2 por $X")
--   2x1           -> sin valor (lleva 2, paga 1)
create table promociones (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references productos(id) on delete cascade,
  tienda_id uuid not null references tiendas(id) on delete cascade,
  tipo text not null check (tipo in ('2x1','descuento_pct','precio_fijo','n_por_valor')),
  valor numeric,
  cantidad_requerida integer check (cantidad_requerida >= 2),
  descripcion text,
  inicio date not null,
  fin date not null,
  creado_por uuid not null default auth.uid() references perfiles(id),
  check (fin >= inicio),
  check (
    (tipo = '2x1'           and valor is null and cantidad_requerida is null) or
    (tipo = 'descuento_pct' and valor > 0 and valor < 100 and cantidad_requerida is null) or
    (tipo = 'precio_fijo'   and valor > 0 and cantidad_requerida is null) or
    (tipo = 'n_por_valor'   and valor > 0 and cantidad_requerida is not null)
  )
);

create table listas (
  id uuid primary key default gen_random_uuid(),
  hogar_id uuid not null references hogares(id) on delete cascade,
  nombre text not null default 'Lista de mercado',
  estado text not null default 'activa' check (estado in ('activa','cerrada')),
  estrategia text check (estrategia in ('una_tienda','varias_tiendas')),  -- la que el usuario aplicó
  creada_por uuid not null default auth.uid() references perfiles(id),
  creada_en timestamptz not null default now()
);

-- Cada ítem es una NECESIDAD ("Arroz blanco – 2 kg"). El optimizador llena los campos *_asignado.
create table lista_items (
  id uuid primary key default gen_random_uuid(),
  lista_id uuid not null references listas(id) on delete cascade,
  grupo_id uuid not null references grupos_equivalencia(id),
  cantidad numeric not null default 1 check (cantidad > 0),
  unidad text check (unidad in ('g','kg','ml','l','und')),  -- null = 'cantidad' empaques de la presentación elegida
  producto_preferido_id uuid references productos(id) on delete set null,  -- opcional: el usuario fija marca/presentación
  -- resultado del optimizador
  producto_asignado_id uuid references productos(id) on delete set null,
  tienda_asignada_id uuid references tiendas(id) on delete set null,
  unidades_a_comprar integer check (unidades_a_comprar > 0),
  precio_estimado numeric check (precio_estimado >= 0),
  promocion_id uuid references promociones(id) on delete set null,
  -- seguimiento en la compra (lista compartida)
  estado text not null default 'pendiente'
    check (estado in ('pendiente','comprado','no_disponible','sustituido')),
  sustituto_id uuid references productos(id),
  actualizado_por uuid references perfiles(id) default auth.uid(),
  actualizado_en timestamptz not null default now(),
  check (estado <> 'sustituido' or sustituto_id is not null)
);

create table alertas_config (
  usuario_id uuid not null references perfiles(id) on delete cascade,
  tipo text not null check (tipo in ('precio_minimo','subida_fuerte','bajada','promo_nueva','promo_por_vencer','mas_barato_otra_tienda')),
  activa boolean not null default true,
  umbral_pct numeric default 10 check (umbral_pct > 0),   -- aplica a subida_fuerte y bajada
  primary key (usuario_id, tipo)
);

create table notificaciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references perfiles(id) on delete cascade,
  tipo text not null,
  mensaje text not null,
  producto_id uuid references productos(id) on delete cascade,
  promocion_id uuid references promociones(id) on delete cascade,
  leida boolean not null default false,
  fecha timestamptz not null default now()
);

-- Una fila por tienda cuando se cierra una lista ("Terminar compra")
create table compras (
  id uuid primary key default gen_random_uuid(),
  hogar_id uuid not null references hogares(id) on delete cascade,
  lista_id uuid references listas(id) on delete set null,
  tienda_id uuid references tiendas(id) on delete set null,
  total numeric not null check (total >= 0),
  ahorro numeric not null default 0,   -- vs. la tienda de referencia (PRD §6, D-1)
  registrada_por uuid not null default auth.uid() references perfiles(id),
  fecha timestamptz not null default now()
);

create table compra_items (
  id uuid primary key default gen_random_uuid(),
  compra_id uuid not null references compras(id) on delete cascade,
  producto_id uuid not null references productos(id),
  unidades integer not null check (unidades > 0),
  precio_unitario numeric not null check (precio_unitario > 0),  -- precio normal del empaque
  subtotal numeric not null check (subtotal >= 0),               -- ya con la promo aplicada
  promocion_id uuid references promociones(id) on delete set null
);
```

## 3. Funciones de apoyo y triggers de consistencia

Todas las funciones se crean en `public` (`scripts/03_funciones_y_triggers.sql`) con `set search_path = public`. Las de validación y las de membresía son `security definer`.

```sql
-- ¿El usuario actual es miembro de este hogar? (security definer evita recursión de RLS)
create or replace function public.es_miembro(p_hogar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from hogar_miembros
                 where hogar_id = p_hogar and usuario_id = auth.uid());
$$;

create or replace function public.es_admin(p_hogar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from hogar_miembros
                 where hogar_id = p_hogar and usuario_id = auth.uid() and rol = 'admin');
$$;

-- Crea el perfil cuando alguien se registra en Auth
create or replace function public.fn_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger trg_nuevo_usuario
after insert on auth.users
for each row execute function public.fn_nuevo_usuario();

-- Crear hogar: inserta el hogar, agrega al creador como admin y lo deja como hogar activo.
-- Rechaza nombres vacíos y guarda el nombre sin espacios sobrantes (trim).
create or replace function public.crear_hogar(p_nombre text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'no autenticado'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'el nombre del hogar es obligatorio'; end if;
  insert into hogares (nombre) values (trim(p_nombre)) returning id into v_id;
  insert into hogar_miembros (hogar_id, usuario_id, rol) values (v_id, auth.uid(), 'admin');
  update perfiles set hogar_activo_id = v_id where id = auth.uid();
  return v_id;
end;
$$;

-- Generar código de invitación de 6 caracteres (solo miembros del hogar)
create or replace function public.generar_invitacion(p_hogar uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_codigo text;
begin
  if not es_miembro(p_hogar) then raise exception 'no eres miembro de este hogar'; end if;
  loop
    v_codigo := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));  -- 6 caracteres 0-9/A-F
    exit when not exists (select 1 from invitaciones where codigo = v_codigo);
  end loop;
  insert into invitaciones (codigo, hogar_id, creado_por) values (v_codigo, p_hogar, auth.uid());
  return v_codigo;
end;
$$;

-- Unirse con un código (el invitado aún no es miembro, por eso security definer).
-- Acepta el código con espacios o en minúsculas: upper(trim()).
create or replace function public.unirse_hogar(p_codigo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_hogar uuid;
begin
  if auth.uid() is null then raise exception 'no autenticado'; end if;
  select hogar_id into v_hogar from invitaciones
   where codigo = upper(trim(p_codigo)) and expira_en > now();
  if v_hogar is null then raise exception 'código inválido o vencido'; end if;
  insert into hogar_miembros (hogar_id, usuario_id) values (v_hogar, auth.uid())
  on conflict do nothing;
  update perfiles set hogar_activo_id = v_hogar where id = auth.uid();
  return v_hogar;
end;
$$;
```

### Triggers de consistencia

Las funciones de validación son **`security definer`** y comparan con **`is distinct from`**. Con RLS activa, un grupo, producto o tienda de otro hogar es invisible para el usuario: la consulta del trigger devolvía `NULL`, `NULL <> x` no es verdadero y la validación no saltaba (se podía registrar un precio con un producto ajeno si se conocía su id).

```sql
-- El producto debe usar una unidad compatible con su grupo y ser del mismo hogar
create or replace function public.fn_validar_producto() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_tipo text; v_hogar uuid;
begin
  select tipo_medida, hogar_id into v_tipo, v_hogar from grupos_equivalencia where id = new.grupo_id;
  if v_hogar is distinct from new.hogar_id then raise exception 'el grupo pertenece a otro hogar'; end if;
  if (v_tipo = 'peso'    and new.unidad not in ('g','kg'))
  or (v_tipo = 'volumen' and new.unidad not in ('ml','l'))
  or (v_tipo = 'unidad'  and new.unidad <> 'und') then
    raise exception 'unidad % no corresponde a un grupo de tipo %', new.unidad, v_tipo;
  end if;
  return new;
end;
$$;

create trigger trg_validar_producto
before insert or update on public.productos
for each row execute function public.fn_validar_producto();

-- Precios y promociones: el producto y la tienda deben ser del mismo hogar
create or replace function public.fn_validar_mismo_hogar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select hogar_id from productos where id = new.producto_id)
     is distinct from (select hogar_id from tiendas where id = new.tienda_id) then
    raise exception 'producto y tienda pertenecen a hogares distintos';
  end if;
  return new;
end;
$$;

create trigger trg_precios_mismo_hogar before insert or update on public.precios
for each row execute function public.fn_validar_mismo_hogar();
create trigger trg_promos_mismo_hogar before insert or update on public.promociones
for each row execute function public.fn_validar_mismo_hogar();

-- Ítems de lista: grupo, productos (preferido, asignado, sustituto), tienda y promoción
-- del mismo hogar que la lista
create or replace function public.fn_validar_lista_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_hogar uuid;
begin
  select hogar_id into v_hogar from listas where id = new.lista_id;
  if (select hogar_id from grupos_equivalencia where id = new.grupo_id) is distinct from v_hogar
  or (new.producto_preferido_id is not null and
      (select hogar_id from productos where id = new.producto_preferido_id) is distinct from v_hogar)
  or (new.producto_asignado_id is not null and
      (select hogar_id from productos where id = new.producto_asignado_id) is distinct from v_hogar)
  or (new.sustituto_id is not null and
      (select hogar_id from productos where id = new.sustituto_id) is distinct from v_hogar)
  or (new.tienda_asignada_id is not null and
      (select hogar_id from tiendas where id = new.tienda_asignada_id) is distinct from v_hogar)
  or (new.promocion_id is not null and
      (select t.hogar_id from promociones p join tiendas t on t.id = p.tienda_id
        where p.id = new.promocion_id) is distinct from v_hogar) then
    raise exception 'el ítem referencia datos de otro hogar';
  end if;
  return new;
end;
$$;

create trigger trg_validar_lista_item before insert or update on public.lista_items
for each row execute function public.fn_validar_lista_item();

-- Ítems de compra: producto y promoción del mismo hogar que la compra
create or replace function public.fn_validar_compra_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_hogar uuid;
begin
  select hogar_id into v_hogar from compras where id = new.compra_id;
  if (select hogar_id from productos where id = new.producto_id) is distinct from v_hogar
  or (new.promocion_id is not null and
      (select t.hogar_id from promociones p join tiendas t on t.id = p.tienda_id
        where p.id = new.promocion_id) is distinct from v_hogar) then
    raise exception 'el ítem de compra referencia datos de otro hogar';
  end if;
  return new;
end;
$$;

create trigger trg_validar_compra_item before insert or update on public.compra_items
for each row execute function public.fn_validar_compra_item();

-- Compras: la tienda y la lista (si las hay) deben ser del mismo hogar de la compra
create or replace function public.fn_validar_tienda_hogar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tienda_id is not null and
     (select hogar_id from tiendas where id = new.tienda_id) is distinct from new.hogar_id then
    raise exception 'la tienda pertenece a otro hogar';
  end if;
  if new.lista_id is not null and
     (select hogar_id from listas where id = new.lista_id) is distinct from new.hogar_id then
    raise exception 'la lista pertenece a otro hogar';
  end if;
  return new;
end;
$$;

create trigger trg_validar_compra before insert or update on public.compras
for each row execute function public.fn_validar_tienda_hogar();

-- lista_items: marca de última edición para Realtime (last-write-wins).
-- search_path fijo desde el script 11 (advisor 0011).
create or replace function public.fn_tocar_lista_item() returns trigger
language plpgsql set search_path = public as $$
begin
  new.actualizado_en := now();
  new.actualizado_por := coalesce(auth.uid(), new.actualizado_por);
  return new;
end;
$$;

create trigger trg_tocar_lista_item before update on public.lista_items
for each row execute function public.fn_tocar_lista_item();
```

### Permisos de ejecución

```sql
-- RPC de hogares: solo usuarios autenticados (script 03; se repite en el 11)
revoke execute on function public.crear_hogar(text)        from public, anon;
revoke execute on function public.generar_invitacion(uuid) from public, anon;
revoke execute on function public.unirse_hogar(text)       from public, anon;
grant  execute on function public.crear_hogar(text)        to authenticated;
grant  execute on function public.generar_invitacion(uuid) to authenticated;
grant  execute on function public.unirse_hogar(text)       to authenticated;

-- Script 11: las usan las políticas de RLS y Storage, solo authenticated
revoke execute on function public.es_miembro(uuid) from public, anon;
revoke execute on function public.es_admin(uuid)   from public, anon;
grant  execute on function public.es_miembro(uuid) to authenticated;
grant  execute on function public.es_admin(uuid)   to authenticated;

-- Script 11: funciones de trigger; nadie las llama por la API (los triggers se disparan igual).
-- Una sentencia por función: fn_nuevo_usuario, fn_validar_producto, fn_validar_mismo_hogar,
-- fn_validar_lista_item, fn_validar_compra_item, fn_validar_tienda_hogar, fn_tocar_lista_item
revoke execute on function public.fn_nuevo_usuario()        from public, anon, authenticated;
revoke execute on function public.fn_validar_producto()     from public, anon, authenticated;
-- ... (igual para las demás)
```

## 4. Vistas (cálculo, no almacenamiento)

Todas con `security_invoker = true` para que respeten la RLS de quien consulta.

```sql
-- Último precio por producto y tienda, con precio normalizado:
--   g/kg -> por kg · ml/l -> por litro · und -> por unidad (valor / cantidad)
create view v_precio_actual with (security_invoker = true) as
select distinct on (p.producto_id, p.tienda_id)
  p.producto_id, p.tienda_id, pr.hogar_id, pr.grupo_id,
  p.valor, p.fecha, p.origen,
  pr.cantidad, pr.unidad,
  case pr.unidad when 'g' then 'kg' when 'kg' then 'kg'
                 when 'ml' then 'l' when 'l' then 'l' else 'und' end as unidad_base,
  round(p.valor / (pr.cantidad * case pr.unidad when 'g' then 0.001 when 'ml' then 0.001 else 1 end), 2)
    as precio_unidad_base
from precios p
join productos pr on pr.id = p.producto_id
order by p.producto_id, p.tienda_id, p.fecha desc;

-- Historial resumido por producto y tienda
--   anterior            = último precio DISTINTO al actual (registrar el mismo precio otra vez no lo cambia)
--   fecha_ultimo_cambio = fecha en que empezó a regir el precio actual
--   variacion_pct       = actual vs. anterior
create view v_historial_resumen with (security_invoker = true) as
with ordenados as (
  select producto_id, tienda_id, valor, fecha,
         lag(valor) over (partition by producto_id, tienda_id order by fecha) as valor_previo,
         first_value(valor) over (partition by producto_id, tienda_id order by fecha desc) as valor_actual
  from precios
),
resumen as (
  select
    producto_id, tienda_id,
    max(valor_actual) as actual,
    (array_agg(valor order by fecha desc) filter (where valor <> valor_actual))[1] as anterior,
    min(valor) as minimo,
    max(valor) as maximo,
    round(avg(valor), 2) as promedio,
    max(fecha) as ultima_fecha,
    max(fecha) filter (where valor_previo is not null and valor <> valor_previo) as fecha_ultimo_cambio
  from ordenados
  group by producto_id, tienda_id
)
select *,
  round((actual - anterior) / nullif(anterior, 0) * 100, 1) as variacion_pct
from resumen;

-- Promociones vigentes hoy
create view v_promociones_vigentes with (security_invoker = true) as
select * from promociones
where current_date between inicio and fin;

-- Estadísticas mensuales por hogar (gasto, ahorro, # compras, presupuesto)
create view v_estadisticas_mes with (security_invoker = true) as
select
  c.hogar_id,
  date_trunc('month', c.fecha) as mes,
  sum(c.total) as gasto_total,
  sum(c.ahorro) as ahorro_total,
  count(*) as num_compras,
  h.presupuesto_mensual
from compras c
join hogares h on h.id = c.hogar_id
group by c.hogar_id, date_trunc('month', c.fecha), h.presupuesto_mensual;
```

Las vistas de "productos más comprados", "tiendas más usadas", "productos que más subieron" y "promociones aprovechadas" se definen en la semana en que se construya Estadísticas (todas salen de `compra_items`, `compras` y `v_historial_resumen`).

## 5. Row Level Security

La RLS se activa en `scripts/02_tablas.sql`, junto con cada tabla; las políticas están en `scripts/06_rls_y_permisos.sql`. Todas son **`to authenticated`**. En las que comparan con el usuario actual se usa el wrapper **`(select auth.uid())`** (script 11, advisor 0003), para que se evalúe una vez por consulta y no por fila.

```sql
alter table hogares             enable row level security;
alter table perfiles            enable row level security;
alter table hogar_miembros      enable row level security;
alter table invitaciones        enable row level security;
alter table tiendas             enable row level security;
alter table categorias          enable row level security;
alter table grupos_equivalencia enable row level security;
alter table productos           enable row level security;
alter table precios             enable row level security;
alter table promociones         enable row level security;
alter table listas              enable row level security;
alter table lista_items         enable row level security;
alter table alertas_config      enable row level security;
alter table notificaciones      enable row level security;
alter table compras             enable row level security;
alter table compra_items        enable row level security;

-- Hogares: se crean con crear_hogar(); los miembros ven, el admin edita/borra
create policy hogares_select on hogares for select to authenticated using (es_miembro(id));
create policy hogares_update on hogares for update to authenticated
  using (es_admin(id)) with check (es_admin(id));
create policy hogares_delete on hogares for delete to authenticated using (es_admin(id));

-- Perfiles: ves el tuyo y el de quienes comparten hogar contigo; solo editas el tuyo
create policy perfiles_select on perfiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from hogar_miembros m where m.usuario_id = perfiles.id and es_miembro(m.hogar_id)));
create policy perfiles_update on perfiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and (hogar_activo_id is null or es_miembro(hogar_activo_id)));

-- Miembros: se insertan solo vía crear_hogar()/unirse_hogar(); puedes salirte o el admin te saca
create policy miembros_select on hogar_miembros for select to authenticated
  using (es_miembro(hogar_id));
create policy miembros_delete on hogar_miembros for delete to authenticated
  using (usuario_id = (select auth.uid()) or es_admin(hogar_id));

-- Invitaciones: se crean con generar_invitacion(); los miembros las ven y borran
create policy invitaciones_select on invitaciones for select to authenticated
  using (es_miembro(hogar_id));
create policy invitaciones_delete on invitaciones for delete to authenticated
  using (es_miembro(hogar_id));

-- Categorías: lectura para cualquier usuario autenticado (la semilla la carga 09_semilla.sql)
create policy categorias_select on categorias for select to authenticated using (true);

-- Tablas con hogar_id directo: los miembros hacen todo
create policy tiendas_all on tiendas for all to authenticated
  using (es_miembro(hogar_id)) with check (es_miembro(hogar_id));
create policy grupos_all on grupos_equivalencia for all to authenticated
  using (es_miembro(hogar_id)) with check (es_miembro(hogar_id));
create policy productos_all on productos for all to authenticated
  using (es_miembro(hogar_id)) with check (es_miembro(hogar_id));
create policy listas_all on listas for all to authenticated
  using (es_miembro(hogar_id)) with check (es_miembro(hogar_id));
create policy compras_all on compras for all to authenticated
  using (es_miembro(hogar_id)) with check (es_miembro(hogar_id));

-- Precios: historial inmutable -> solo leer e insertar (y borrar un registro equivocado)
create policy precios_select on precios for select to authenticated
  using (es_miembro((select hogar_id from tiendas t where t.id = tienda_id)));
create policy precios_insert on precios for insert to authenticated
  with check (es_miembro((select hogar_id from tiendas t where t.id = tienda_id))
              and registrado_por = (select auth.uid()));
create policy precios_delete on precios for delete to authenticated
  using (es_miembro((select hogar_id from tiendas t where t.id = tienda_id)));

-- Promociones: por el hogar de la tienda
create policy promociones_all on promociones for all to authenticated
  using (es_miembro((select hogar_id from tiendas t where t.id = tienda_id)))
  with check (es_miembro((select hogar_id from tiendas t where t.id = tienda_id)));

-- Ítems: por el hogar de la lista / compra
create policy lista_items_all on lista_items for all to authenticated
  using (es_miembro((select hogar_id from listas l where l.id = lista_id)))
  with check (es_miembro((select hogar_id from listas l where l.id = lista_id)));
create policy compra_items_all on compra_items for all to authenticated
  using (es_miembro((select hogar_id from compras c where c.id = compra_id)))
  with check (es_miembro((select hogar_id from compras c where c.id = compra_id)));

-- Alertas y notificaciones: personales
create policy alertas_all on alertas_config for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy notificaciones_select on notificaciones for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy notificaciones_update on notificaciones for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
-- notificaciones se insertan solo desde la Edge Function enviar-alertas (service role, salta RLS)
```

### Permisos de tabla

La RLS decide qué filas; los `grant` deciden si el rol puede tocar la tabla. Son explícitos porque los proyectos nuevos de Supabase pueden no exponer automáticamente las tablas de `public`. `anon` no recibe nada: la app siempre trabaja con sesión iniciada.

```sql
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on v_precio_actual, v_historial_resumen,
                v_promociones_vigentes, v_estadisticas_mes to authenticated;
```

## 6. Storage

- Bucket privado `etiquetas`, creado por SQL (`scripts/07_storage.sql`) con **límite de 5 MB por foto** (`5242880` bytes) y solo estos tipos MIME: `image/jpeg`, `image/png`, `image/webp` e `image/heic`. Ruta de cada foto: `{hogar_id}/{uuid}.jpg`.
- Política: un usuario lee/sube/borra un objeto solo si es miembro del hogar del primer segmento de la ruta.

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('etiquetas', 'etiquetas', false, 5242880,             -- 5 MB por foto
        array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

create policy etiquetas_rw on storage.objects for all to authenticated
  using (bucket_id = 'etiquetas'
         and public.es_miembro(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'etiquetas'
              and public.es_miembro(((storage.foldername(name))[1])::uuid));
```

- La app muestra fotos con URL firmada de corta duración (`createSignedUrl`, ~60 s).

## 7. Alertas automáticas (se implementa en la semana 7)

Implementado en `scripts/10_alertas_semana7.sql` (migración `20261026000000_alertas_corregidas.sql`). Un trigger `after insert on precios` y un `pg_cron` diario llaman a la Edge Function `enviar-alertas` con `pg_net`. **La URL del proyecto y la llave no se escriben en el SQL**: se guardan en Supabase Vault (`url_enviar_alertas` y `service_role_key`) y la función las lee de ahí.

La llamada HTTP está en un paso intermedio, `fn_llamar_enviar_alertas(jsonb)`, que reutilizan el trigger y el cron:

- **Sin secretos en Vault** solo emite un `warning` y regresa: no lanza error, así que **no bloquea los inserts en `precios`**.
- Cualquier error al encolar la llamada HTTP también se captura como `warning` por la misma razón.
- `fn_llamar_enviar_alertas` y `fn_revisar_alertas` no se pueden llamar por la API (`revoke execute ... from public, anon, authenticated`).
- El script es idempotente: si `pg_net` había quedado en `public`, lo reinstala en `extensions`.

```sql
create or replace function public.fn_llamar_enviar_alertas(p_body jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_url   text;
  v_llave text;
begin
  select decrypted_secret into v_url   from vault.decrypted_secrets where name = 'url_enviar_alertas';
  select decrypted_secret into v_llave from vault.decrypted_secrets where name = 'service_role_key';

  if v_url is null or v_llave is null then
    raise warning 'alertas: faltan secretos en Vault (url_enviar_alertas / service_role_key); se omite la llamada';
    return;
  end if;

  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'Authorization', 'Bearer ' || v_llave),
    body    := p_body
  );
exception when others then
  raise warning 'alertas: no se pudo encolar la llamada a enviar-alertas: %', sqlerrm;
end;
$$;

create or replace function public.fn_revisar_alertas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform fn_llamar_enviar_alertas(jsonb_build_object('precio_id', new.id));
  return new;
end;
$$;

revoke execute on function public.fn_llamar_enviar_alertas(jsonb) from public, anon, authenticated;
revoke execute on function public.fn_revisar_alertas()            from public, anon, authenticated;

create trigger trg_precio_nuevo
after insert on public.precios
for each row execute function public.fn_revisar_alertas();

-- Diario a las 13:00 UTC (= 8:00 hora Colombia): promociones por vencer.
-- cron.schedule con el mismo nombre reemplaza el job si ya existe.
select cron.schedule(
  'revisar-promos-por-vencer',
  '0 13 * * *',
  $$ select public.fn_llamar_enviar_alertas('{"tipo":"promo_por_vencer"}'::jsonb) $$
);
```

## 8. Índices

Script 05 (índices de consulta) y script 11 (índices para llaves foráneas, advisor 0001; los borrados en cascada y los joins los usan).

```sql
-- scripts/05_indices.sql
create index idx_precios_producto_tienda_fecha on precios(producto_id, tienda_id, fecha desc);
create index idx_precios_tienda on precios(tienda_id);
create index idx_promociones_tienda_fechas on promociones(tienda_id, inicio, fin);
create index idx_promociones_producto on promociones(producto_id);
create index idx_lista_items_lista on lista_items(lista_id);
create index idx_tiendas_hogar on tiendas(hogar_id);
create index idx_productos_hogar on productos(hogar_id);
create index idx_productos_grupo on productos(grupo_id);
create index idx_grupos_hogar on grupos_equivalencia(hogar_id);
create index idx_listas_hogar on listas(hogar_id);
create index idx_compras_hogar_fecha on compras(hogar_id, fecha);
create index idx_compra_items_compra on compra_items(compra_id);
create index idx_compra_items_producto on compra_items(producto_id);
create index idx_notificaciones_usuario on notificaciones(usuario_id, leida);
create index idx_hogar_miembros_usuario on hogar_miembros(usuario_id);  -- es_miembro() por usuario
create index idx_invitaciones_hogar on invitaciones(hogar_id);
create unique index uq_productos_codigo_barras on productos(hogar_id, codigo_barras)
  where codigo_barras is not null;
-- Búsqueda por similitud (pg_trgm vive en el esquema extensions en Supabase)
create index idx_productos_nombre_trgm on productos using gin (nombre extensions.gin_trgm_ops);
create index idx_grupos_nombre_trgm on grupos_equivalencia using gin (nombre extensions.gin_trgm_ops);

-- scripts/11_correcciones_advisors.sql (llaves foráneas sin índice)
create index if not exists idx_perfiles_hogar_activo        on perfiles(hogar_activo_id);
create index if not exists idx_invitaciones_creado_por      on invitaciones(creado_por);
create index if not exists idx_grupos_categoria             on grupos_equivalencia(categoria_id);
create index if not exists idx_precios_registrado_por       on precios(registrado_por);
create index if not exists idx_promociones_creado_por       on promociones(creado_por);
create index if not exists idx_listas_creada_por            on listas(creada_por);
create index if not exists idx_lista_items_grupo            on lista_items(grupo_id);
create index if not exists idx_lista_items_preferido        on lista_items(producto_preferido_id);
create index if not exists idx_lista_items_asignado         on lista_items(producto_asignado_id);
create index if not exists idx_lista_items_tienda           on lista_items(tienda_asignada_id);
create index if not exists idx_lista_items_promocion        on lista_items(promocion_id);
create index if not exists idx_lista_items_sustituto        on lista_items(sustituto_id);
create index if not exists idx_lista_items_actualizado_por  on lista_items(actualizado_por);
create index if not exists idx_notificaciones_producto      on notificaciones(producto_id);
create index if not exists idx_notificaciones_promocion     on notificaciones(promocion_id);
create index if not exists idx_compras_lista                on compras(lista_id);
create index if not exists idx_compras_tienda               on compras(tienda_id);
create index if not exists idx_compras_registrada_por       on compras(registrada_por);
create index if not exists idx_compra_items_promocion       on compra_items(promocion_id);
```

## 9. Datos semilla (en la migración de la semana 3)

Categorías iniciales (lista fija, ajustable antes de la migración): Granos y cereales · Lácteos y huevos · Carnes y embutidos · Frutas y verduras · Aceites y grasas · Panadería · Bebidas · Café y chocolate · Enlatados y conservas · Aseo del hogar · Aseo personal · Otros.
