# Convención de acceso a datos — MercApp

Estado: implementado en la rama `feature/base-datos` (§1 a §4). El typecheck pasa. Los embeds (`grupos_equivalencia`, `tiendas`, `productos`) infieren tipos sin `.returns<>()`.

Base: TRD §2 (`supabase-js` directo, sin librería de data fetching; toda consulta filtra por hogar activo) y TRD §7 (ante falla de red, reintento simple sin perder lo escrito).

## 1. Hooks

### Reglas
- `useConsulta` es el único que hace fetch y maneja estados.
- Los hooks de dominio hacen lecturas. Las mutaciones son funciones sueltas exportadas del mismo archivo.
- Las mutaciones nunca lanzan: devuelven `Resultado<T>`.
- Todas las mutaciones terminan en `.select(...).single()`. RLS no da error en un update o delete que afecta 0 filas; con `.single()` llega `PGRST116`.
- Se filtra con `.eq('hogar_id', hogarId)` usando `hogarActivo?.id`, nunca el objeto. RLS deja ver todos los hogares del usuario, así que este filtro es obligatorio.
- `categorias` es global y no se filtra. `precios` no tiene `hogar_id`: se lee de `v_precio_actual`.
- Recarga: al enfocar la pantalla, y con `refrescar()` tras mutar en la misma pantalla.
- Todo filtro debe ir dentro de la `clave`.

### `src/hooks/useConsulta.ts`
```ts
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { mensajeError } from '@/lib/errores';

export type Consulta<T> = {
  data: T | null;
  cargando: boolean;    // primera carga, sin datos que mostrar
  refrescando: boolean; // recarga con datos visibles
  error: string | null; // siempre en español
  refrescar: () => Promise<void>;
};

type Interno<T> = { clave: string | null; data: T | null; error: string | null; enCurso: boolean };

/** clave null = consulta apagada (sin hogar, sin id). */
export function useConsulta<T>(
  clave: string | null,
  consultar: () => PromiseLike<{ data: T | null; error: unknown }>
): Consulta<T> {
  const [estado, setEstado] = useState<Interno<T>>({ clave: null, data: null, error: null, enCurso: false });
  const ultimoPedido = useRef(0);
  const consultarRef = useRef(consultar);
  consultarRef.current = consultar;

  const refrescar = useCallback(async () => {
    if (clave === null) return;
    const pedido = ++ultimoPedido.current;
    setEstado((e) => ({ clave, data: e.clave === clave ? e.data : null, error: null, enCurso: true }));
    let data: T | null = null;
    let error: string | null = null;
    try {
      const r = await consultarRef.current();
      if (r.error) error = mensajeError(r.error);
      else data = r.data;
    } catch (e) {
      error = mensajeError(e);
    }
    if (pedido !== ultimoPedido.current) return; // llegó otra más nueva
    setEstado((e) => ({ clave, data: error ? e.data : data, error, enCurso: false }));
  }, [clave]);

  useFocusEffect(useCallback(() => { void refrescar(); }, [refrescar]));

  const vigente = estado.clave === clave;
  const data = vigente ? estado.data : null;
  const enCurso = vigente ? estado.enCurso : clave !== null;
  return {
    data,
    error: vigente ? estado.error : null,
    cargando: enCurso && data === null,
    refrescando: enCurso && data !== null,
    refrescar,
  };
}
```

### `src/hooks/useTiendas.ts`
```ts
import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { DatosTienda, Tienda } from '@/types/dominio';

export function useTiendas({ soloActivas = false }: { soloActivas?: boolean } = {}) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<Tienda[]>(
    hogarId && `tiendas:${hogarId}:${soloActivas}`,
    () => {
      // hogarId! es seguro: con clave null esto no se ejecuta.
      let q = supabase.from('tiendas').select('*').eq('hogar_id', hogarId!);
      if (soloActivas) q = q.eq('activa', true);
      return q.order('favorita', { ascending: false }).order('nombre');
    }
  );
  return { ...consulta, tiendas: consulta.data ?? [] };
}

export function useTienda(id: string | undefined) {
  // data === null, sin error y sin cargando: la tienda no existe o ya se borró.
  return useConsulta<Tienda>(id ? `tienda:${id}` : null, () =>
    supabase.from('tiendas').select('*').eq('id', id!).maybeSingle()
  );
}

export function crearTienda(hogarId: string, datos: DatosTienda): Promise<Resultado<Tienda>> {
  return aResultado(supabase.from('tiendas').insert({ ...datos, hogar_id: hogarId }).select().single());
}
export function actualizarTienda(id: string, cambios: Partial<DatosTienda>): Promise<Resultado<Tienda>> {
  return aResultado(supabase.from('tiendas').update(cambios).eq('id', id).select().single());
}
export function eliminarTienda(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('tiendas').delete().eq('id', id).select('id').single());
}
```

### Uso en pantalla
```tsx
const { tiendas, cargando, error, refrescar } = useTiendas();
if (cargando) return <Screen><EncabezadoHogar titulo="Tiendas" /><EstadoCarga /></Screen>;
if (error && tiendas.length === 0)
  return <Screen><EncabezadoHogar titulo="Tiendas" /><EstadoError mensaje={error} onReintentar={refrescar} /></Screen>;
// tiendas.length === 0 -> EstadoVacio; si no -> FlatList

// Mutación: el formulario conserva lo escrito si falla (TRD §7).
const r = await crearTienda(hogarActivo!.id, datos);
if (!r.ok) { setError(r.error); toast.error(r.error); return; }
toast.success('¡Tienda agregada!');
router.back();
```

### `src/types/dominio.ts`
```ts
import type { Tables, TablesInsert } from '@/types/database.types';
export type Tienda = Tables<'tiendas'>;
export type DatosTienda = Omit<TablesInsert<'tiendas'>, 'id' | 'hogar_id' | 'creado_en'>;
export type Producto = Tables<'productos'>;
export type DatosProducto = Omit<TablesInsert<'productos'>, 'id' | 'hogar_id' | 'creado_en'>;
export type Grupo = Tables<'grupos_equivalencia'>;
export type DatosGrupo = Omit<TablesInsert<'grupos_equivalencia'>, 'id' | 'hogar_id' | 'creado_en'>;
export type PrecioActual = Tables<'v_precio_actual'>;
```

### Resto de dominios (mismo molde)
| Archivo | Exporta |
| --- | --- |
| `useGrupos.ts` | `useGrupos()`, `useCategorias()` (sin filtro de hogar, clave `'categorias'`), `crearGrupo`, `actualizarGrupo`, `eliminarGrupo` |
| `useProductos.ts` | `useProductos({ grupoId?, busqueda? })`, `useProducto(id)`, `crearProducto`, `actualizarProducto`, `eliminarProducto` |
| `usePrecios.ts` | `usePreciosProducto(productoId)`, `usePreciosTienda(tiendaId)`, `registrarPrecioManual({ productoId, tiendaId, valor, fecha? })` |

- `useProductos` hace `select('*, grupos_equivalencia(nombre, tipo_medida)')`, filtra por `hogar_id`, ordena por `nombre`. `busqueda` usa `.ilike('nombre', ...)`.
- `usePreciosProducto` y `usePreciosTienda` leen `v_precio_actual` filtrando por `hogar_id` más el id, y embeben `tiendas(nombre, activa)` o `productos(nombre, marca)`. Si un embed no infiere tipos, usar `.returns<...>()`.
- `registrarPrecioManual` inserta en `precios` con `origen: 'manual'`, sin update ni delete: el historial es inmutable.

## 2. `src/lib/errores.ts`
Clasifica primero por `code` o `name`; solo usa texto como apoyo. Nunca devuelve `error.message`. Es puro.

```ts
type ErrorCrudo = { name?: string; message?: string; code?: string };

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

export const ERROR_GENERAL = 'Algo salió mal. Intenta de nuevo en un momento.';
const RED = 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.';

const NOMBRES_RED = ['AuthRetryableFetchError', 'FunctionsFetchError', 'FunctionsRelayError', 'AbortError'];
const TEXTO_RED = /network request failed|failed to fetch|load failed|fetch failed|networkerror|timed? ?out|abort/i;

// Excepciones propias (raise exception, P0001), con el texto de las migraciones.
const POR_RAISE: [RegExp, string][] = [
  [/no autenticado/i, 'Tu sesión venció. Inicia sesión de nuevo.'],
  [/nombre del hogar es obligatorio/i, 'Ponle un nombre a tu hogar.'],
  [/no eres miembro/i, 'No tienes acceso a este hogar.'],
  [/código inválido o vencido/i, 'Código inválido o vencido.'],
  [/grupo pertenece a otro hogar/i, 'Ese grupo es de otro hogar. Elige uno de este hogar.'],
  [/unidad .* no corresponde/i, 'Esa unidad no sirve para este grupo. Elige una compatible.'],
  [/hogares distintos|otro hogar/i, 'Esos datos son de otro hogar. Revisa lo que elegiste.'],
];

const POR_RESTRICCION: Record<string, string> = {
  grupos_equivalencia_hogar_id_nombre_key: 'Ya tienes un grupo con ese nombre.',
  uq_productos_codigo_barras: 'Ya tienes un producto con ese código de barras.',
  productos_grupo_id_fkey: 'Este grupo tiene productos. Muévelos o elimínalos primero.',
  lista_items_grupo_id_fkey: 'Este grupo está en una lista de mercado. Quítalo de la lista primero.',
  compra_items_producto_id_fkey: 'Este producto ya está en compras registradas, por eso no se puede eliminar.',
  lista_items_sustituto_id_fkey: 'Este producto se usó como sustituto en una lista, por eso no se puede eliminar.',
  precios_valor_check: 'El precio debe ser mayor que cero.',
  productos_cantidad_check: 'La cantidad debe ser mayor que cero.',
};

const POR_CODIGO: Record<string, string> = {
  // Postgres
  '23505': 'Ya existe un registro con esos datos.',
  '23502': 'Falta un dato obligatorio.',
  '23514': 'Revisa los datos: alguno no es válido.',
  '22P02': 'Revisa los datos: alguno tiene un formato incorrecto.',
  '22001': 'Ese texto es muy largo. Acórtalo un poco.',
  '22003': 'Ese número está fuera del rango permitido.',
  '42501': 'No tienes permiso para hacer esto en este hogar.',
  '57014': 'Esto tardó demasiado. Intenta de nuevo.',
  '40001': 'Hubo un cruce con otro cambio. Intenta de nuevo.',
  '40P01': 'Hubo un cruce con otro cambio. Intenta de nuevo.',
  // PostgREST
  PGRST116: 'No encontramos ese dato. Puede que alguien del hogar ya lo haya borrado.',
  PGRST301: 'Tu sesión venció. Inicia sesión de nuevo.',
  PGRST303: 'Tu sesión venció. Inicia sesión de nuevo.',
  PGRST000: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST001: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST002: 'El servicio no está disponible ahora. Intenta en un momento.',
  PGRST003: 'El servicio está ocupado. Intenta en un momento.',
  // Auth
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Aún no confirmas tu correo.',
  email_exists: 'Ya hay una cuenta con ese correo.',
  user_already_exists: 'Ya hay una cuenta con ese correo.',
  email_address_invalid: 'Ese correo no parece válido.',
  weak_password: 'Esa contraseña es muy débil. Usa al menos 6 caracteres.',
  same_password: 'La nueva contraseña debe ser distinta a la anterior.',
  otp_expired: 'El código venció o no es válido. Pide uno nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  over_email_send_rate_limit: 'Ya enviamos varios correos. Espera unos minutos e intenta de nuevo.',
  signup_disabled: 'Por ahora no se pueden crear cuentas nuevas.',
  session_not_found: 'Tu sesión venció. Inicia sesión de nuevo.',
  session_expired: 'Tu sesión venció. Inicia sesión de nuevo.',
  refresh_token_not_found: 'Tu sesión venció. Inicia sesión de nuevo.',
};

// Auth a veces responde sin code.
const POR_TEXTO_AUTH: [RegExp, string][] = [
  [/invalid login credentials/i, POR_CODIGO.invalid_credentials],
  [/not confirmed/i, POR_CODIGO.email_not_confirmed],
  [/already (been )?registered/i, POR_CODIGO.email_exists],
  [/rate limit/i, POR_CODIGO.over_request_rate_limit],
  [/auth session missing/i, POR_CODIGO.session_not_found],
];

export function esErrorDeRed(error: unknown): boolean {
  const e = (error ?? {}) as ErrorCrudo;
  if (NOMBRES_RED.includes(e.name ?? '')) return true;
  return !e.code && TEXTO_RED.test(String(e.message ?? ''));
}

export function mensajeError(error: unknown, fallback: string = ERROR_GENERAL): string {
  const e = (error ?? {}) as ErrorCrudo;
  const code = e.code ?? '';
  const texto = String(e.message ?? '');

  if (esErrorDeRed(e)) return RED;
  if (code === 'P0001') {
    const hit = POR_RAISE.find(([re]) => re.test(texto));
    if (hit) return hit[1];
  }
  const restriccion = /constraint "([^"]+)"/.exec(texto)?.[1];
  if (restriccion && POR_RESTRICCION[restriccion]) return POR_RESTRICCION[restriccion];
  if (code === '23503') {
    return /update or delete on table/i.test(texto)
      ? 'No se puede eliminar porque tiene información asociada.'
      : 'Lo que elegiste ya no existe. Actualiza e intenta de nuevo.';
  }
  if (POR_CODIGO[code]) return POR_CODIGO[code];
  const auth = POR_TEXTO_AUTH.find(([re]) => re.test(texto));
  if (auth) return auth[1];

  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[mensajeError] sin mapear:', error);
  return fallback;
}

export async function aResultado<T>(
  op: PromiseLike<{ data: T | null; error: unknown }>,
  fallback?: string
): Promise<Resultado<T>> {
  try {
    const { data, error } = await op;
    if (error) return { ok: false, error: mensajeError(error, fallback) };
    if (data === null) return { ok: false, error: fallback ?? ERROR_GENERAL };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: mensajeError(e, fallback) };
  }
}
```

Regla para pantallas: prohibido mostrar `error.message` o `(e as Error).message`. Verificación: `grep -rn "\.message" app src` solo debe dar los regex de `login`, `registro` y `confirmar`, las dos lecturas internas de `src/lib/errores.ts` y `app/(auth)/recuperar.tsx` (pendiente de migrar a `mensajeError`).

## 3. `src/components/ui.tsx`
Agregar solo estos dos componentes, sin tocar los existentes. Requiere importar `Ionicons`.

```tsx
export function EstadoCarga({ mensaje }: { mensaje?: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator size="large" color={colors.primary} />
      {mensaje ? <Text className="text-sm text-ink-muted">{mensaje}</Text> : null}
    </View>
  );
}

export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-6">
      <Ionicons name="cloud-offline-outline" size={48} color={colors.inkMuted} />
      <Text className="text-center text-lg font-semibold text-ink">No pudimos cargar esto</Text>
      <Text className="text-center text-sm text-ink-muted">{mensaje}</Text>
      <View className="mt-2 w-full max-w-xs">
        <Button title="Reintentar" variant="secondary" onPress={onReintentar} />
      </View>
    </View>
  );
}
```

## 4. Archivos de la base compartida
Crear:
- `src/lib/errores.ts`
- `src/lib/formato.ts`: `formatearPrecio(valor)` (`$8.500`, sin `Intl`) y `formatearPrecioUnidad(valor, unidadBase)` (`$17.000/kg`).
- `src/lib/rutas.ts` (ver §5)
- `src/types/dominio.ts`
- `src/hooks/useConsulta.ts`, `useTiendas.ts`, `useGrupos.ts`, `useProductos.ts`, `usePrecios.ts`
- `src/components/EncabezadoSecundario.tsx`: título más flecha atrás, con `router.canGoBack() ? router.back() : router.replace('/(tabs)')`.

Modificar:
- `src/components/ui.tsx` (§3) (importa `Ionicons`)
- `app/selector-hogar.tsx`: usar `mensajeError`; cambiar `Alert.alert` por `toast.error`, porque `Alert` no se ve en web.
- `app/(onboarding)/hogar.tsx`: usar `mensajeError`.
- `app/(auth)/login.tsx`, `registro.tsx`, `confirmar.tsx`: solo el `error.message` de cierre. Conservar el regex de login que lleva a confirmar el correo.

No tocar: `app/_layout.tsx`, `src/providers/*`, `app/(auth)/recuperar.tsx`, `src/types/database.types.ts`, `supabase/`, `scripts/`.

No crear `src/lib/errores.test.ts` todavía: Vitest se instala en la semana 5 y `tsconfig` incluye `**/*.ts`.

## 5. Pantallas de tiendas y productos
No se crea ni toca ningún layout: el `Stack` raíz registra solas las rutas nuevas y el `Gate` ya las protege. Cada pantalla usa `Screen` más `EncabezadoSecundario`.

| | Tiendas | Productos |
| --- | --- | --- |
| Lista | `app/(tabs)/tiendas.tsx` (modificar) | `app/productos/index.tsx` |
| Crear | `app/tiendas/nueva.tsx` | `app/productos/nuevo.tsx` |
| Detalle | `app/tiendas/[id]/index.tsx` | `app/productos/[id]/index.tsx` |
| Editar | `app/tiendas/[id]/editar.tsx` | `app/productos/[id]/editar.tsx` |
| Componentes | `src/components/tiendas/*` | `src/components/productos/*` |

Reglas:
- Prohibido crear `app/tiendas/index.tsx`: chocaría con `app/(tabs)/tiendas.tsx`.
- Cada tarea edita solo el hook de su dominio (`useTiendas`; o `useProductos` y `useGrupos`) y no toca `src/lib/*`, `ui.tsx` ni el territorio de la otra.
- Precios: siempre con `formato.ts`, en semibold o bold (Design Brief §3).
- Tras guardar: `router.back()`. La lista se recarga sola al recuperar el foco.
- Confirmaciones en la pantalla (botón en dos pasos), no con `Alert`.
- Borrar una tienda borra en cascada sus `precios` y `promociones`: advertirlo y ofrecer "Desactivar".

Rutas entre dominios: pasan por `src/lib/rutas.ts`, porque una ruta aún sin mergear rompe `typecheck` con `typedRoutes`.
```ts
import type { Href } from 'expo-router';
export const rutas = {
  registrarPrecio: (p: { tiendaId?: string; productoId?: string }) =>
    ({ pathname: '/precios/nuevo', params: p }) as unknown as Href,
  detalleProducto: (id: string) => `/productos/${id}` as Href,
  detalleTienda: (id: string) => `/tiendas/${id}` as Href,
};
```
Tras crear rutas, correr `npx expo start` una vez para regenerar los tipos antes de `npm run typecheck`.

## Notas de mantenimiento
- `npm run db:types` sobrescribe `src/types/database.types.ts` y borra los atajos del final (`Hogar`, `Perfil`, `HogarMiembro`, `Categoria`, `Unidad`, `TipoMedida`, `RolMiembro`): reponerlos tras regenerar.
- `v_precio_actual` tiene todas las columnas nullable en los tipos generados.
- Los nombres de restricciones de `POR_RESTRICCION` y los textos de `POR_RAISE` coinciden con `supabase/migrations/`; si algún día cambian, el mensaje cae en el genérico.
- `PGRST116` y `42501` siguen la documentación de PostgREST; confirmar en las pruebas de RLS.
