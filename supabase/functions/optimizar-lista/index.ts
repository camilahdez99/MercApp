// Edge Function `optimizar-lista` (TRD §2.2).
//
// Entrada:  POST { lista_id: string (uuid), limite_tiendas?: number | null }
// Salida:   200 { referencia, una_tienda, varias_tiendas }  (ver `ResultadoOptimizacion`)
// Errores:  { code } con estado 400 / 401 / 404 / 405 / 500. Nunca se expone texto interno.
//
// Se ejecuta SIEMPRE como el usuario que llama (llave anon + su Authorization),
// así RLS decide qué ve. No se usa la llave de servicio.
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  elegirTiendaReferencia,
  optimizarLista,
  type ItemLista,
  type PrecioProducto,
  type Promocion,
  type Tienda,
  type TipoPromo,
  type Unidad,
} from '../_shared/optimizador.ts';

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LIMITE_TIENDAS = 10;
const PAGINA = 1000;
const MAX_PAGINAS = 10;
const DIAS_COMPRAS = 90;
const ZONA = 'America/Bogota';

class ErrorHttp extends Error {
  constructor(
    readonly estado: number,
    readonly code: string,
  ) {
    super(code);
  }
}

function responder(estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Cualquier fallo al leer datos: se registra en el servidor y el cliente solo ve un code. */
function fallo(donde: string, error: unknown): ErrorHttp {
  console.error(`[optimizar-lista] ${donde}`, error);
  return new ErrorHttp(500, 'error_interno');
}

function esUnidad(x: unknown): x is Unidad {
  return x === 'g' || x === 'kg' || x === 'ml' || x === 'l' || x === 'und';
}

function esTipoPromo(x: unknown): x is TipoPromo {
  return x === '2x1' || x === 'descuento_pct' || x === 'precio_fijo' || x === 'n_por_valor';
}

function numeroONull(x: unknown): number | null {
  if (x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

interface Entrada {
  lista_id: string;
  limite_tiendas: number | null;
}

async function leerEntrada(req: Request): Promise<Entrada> {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    throw new ErrorHttp(400, 'cuerpo_invalido');
  }
  if (typeof cuerpo !== 'object' || cuerpo === null) throw new ErrorHttp(400, 'cuerpo_invalido');
  const { lista_id, limite_tiendas } = cuerpo as Record<string, unknown>;
  if (typeof lista_id !== 'string' || !UUID.test(lista_id)) throw new ErrorHttp(400, 'lista_id_invalido');
  let limite: number | null = null;
  if (limite_tiendas !== undefined && limite_tiendas !== null) {
    if (
      typeof limite_tiendas !== 'number' ||
      !Number.isInteger(limite_tiendas) ||
      limite_tiendas < 1 ||
      limite_tiendas > MAX_LIMITE_TIENDAS
    ) {
      throw new ErrorHttp(400, 'limite_tiendas_invalido');
    }
    limite = limite_tiendas;
  }
  return { lista_id, limite_tiendas: limite };
}

/** "hoy" y el inicio del mes en la zona del hogar (Colombia), como YYYY-MM-DD. */
function fechasBogota(ahora: Date): { hoy: string; inicioMes: string } {
  const hoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
  return { hoy, inicioMes: `${hoy.slice(0, 8)}01` };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new ErrorHttp(405, 'metodo_no_permitido');

    const autorizacion = req.headers.get('Authorization') ?? '';
    const token = autorizacion.replace(/^Bearer\s+/i, '').trim();
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !anon) throw fallo('faltan variables de entorno', null);
    if (!token) throw new ErrorHttp(401, 'sin_sesion');

    const entrada = await leerEntrada(req);

    const supabase = createClient(url, anon, {
      global: { headers: { Authorization: autorizacion } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: usuario, error: errUsuario } = await supabase.auth.getUser(token);
    if (errUsuario || !usuario?.user) throw new ErrorHttp(401, 'sesion_invalida');

    // Lista (RLS: si no es de un hogar del usuario, no aparece).
    const lista = await supabase
      .from('listas')
      .select('id, hogar_id')
      .eq('id', entrada.lista_id)
      .maybeSingle();
    if (lista.error) throw fallo('listas', lista.error);
    if (!lista.data) throw new ErrorHttp(404, 'lista_no_encontrada');
    const hogarId = String(lista.data.hogar_id);

    // Ítems
    const filasItems = await supabase
      .from('lista_items')
      .select('id, grupo_id, cantidad, unidad, producto_preferido_id')
      .eq('lista_id', entrada.lista_id)
      .order('id');
    if (filasItems.error) throw fallo('lista_items', filasItems.error);
    const items: ItemLista[] = [];
    for (const f of filasItems.data ?? []) {
      const cantidad = numeroONull(f.cantidad);
      if (cantidad === null || cantidad <= 0) continue;
      items.push({
        id: String(f.id),
        grupo_id: String(f.grupo_id),
        cantidad,
        unidad: esUnidad(f.unidad) ? f.unidad : null,
        producto_preferido_id: f.producto_preferido_id ? String(f.producto_preferido_id) : null,
      });
    }
    if (items.length === 0) throw new ErrorHttp(400, 'lista_vacia');

    // Tiendas activas del hogar
    const filasTiendas = await supabase
      .from('tiendas')
      .select('id, nombre, activa, favorita')
      .eq('hogar_id', hogarId)
      .eq('activa', true);
    if (filasTiendas.error) throw fallo('tiendas', filasTiendas.error);
    const tiendas: Tienda[] = (filasTiendas.data ?? []).map((t) => ({
      id: String(t.id),
      nombre: String(t.nombre),
      activa: true,
      favorita: t.favorita === true,
    }));
    const idsTiendas = tiendas.map((t) => t.id);

    // Precios vigentes del hogar para los grupos de la lista (se pagina por el límite de filas).
    const grupos = [...new Set(items.map((i) => i.grupo_id))];
    const precios: PrecioProducto[] = [];
    if (idsTiendas.length > 0) {
      for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
        const r = await supabase
          .from('v_precio_actual')
          .select('producto_id, grupo_id, tienda_id, valor, cantidad, unidad')
          .eq('hogar_id', hogarId)
          .in('grupo_id', grupos)
          .in('tienda_id', idsTiendas)
          .order('producto_id')
          .order('tienda_id')
          .range(pagina * PAGINA, (pagina + 1) * PAGINA - 1);
        if (r.error) throw fallo('v_precio_actual', r.error);
        const filas = r.data ?? [];
        for (const f of filas) {
          const valor = numeroONull(f.valor);
          const cantidad = numeroONull(f.cantidad);
          if (!f.producto_id || !f.grupo_id || !f.tienda_id || valor === null || cantidad === null) continue;
          if (!esUnidad(f.unidad)) continue;
          precios.push({
            producto_id: String(f.producto_id),
            grupo_id: String(f.grupo_id),
            tienda_id: String(f.tienda_id),
            valor,
            cantidad,
            unidad: f.unidad,
          });
        }
        if (filas.length < PAGINA) break;
      }
    }

    const { hoy, inicioMes } = fechasBogota(new Date());

    // Promociones vigentes hoy (fecha de Colombia) en tiendas activas
    const promociones: Promocion[] = [];
    if (idsTiendas.length > 0) {
      const r = await supabase
        .from('promociones')
        .select('id, producto_id, tienda_id, tipo, valor, cantidad_requerida')
        .lte('inicio', hoy)
        .gte('fin', hoy)
        .in('tienda_id', idsTiendas);
      if (r.error) throw fallo('promociones', r.error);
      for (const f of r.data ?? []) {
        if (!esTipoPromo(f.tipo)) continue;
        promociones.push({
          id: String(f.id),
          producto_id: String(f.producto_id),
          tienda_id: String(f.tienda_id),
          tipo: f.tipo,
          valor: numeroONull(f.valor),
          cantidad_requerida: numeroONull(f.cantidad_requerida),
        });
      }
    }

    // Compras de los últimos 90 días: tienda de referencia y gasto del mes. Puede estar vacío.
    const desde = new Date(Date.now() - DIAS_COMPRAS * 24 * 60 * 60 * 1000).toISOString();
    const filasCompras = await supabase
      .from('compras')
      .select('tienda_id, total, fecha')
      .eq('hogar_id', hogarId)
      .gte('fecha', desde);
    if (filasCompras.error) throw fallo('compras', filasCompras.error);
    const comprasPorTienda: Record<string, number> = {};
    let gastoMes = 0;
    for (const c of filasCompras.data ?? []) {
      if (c.tienda_id) {
        const id = String(c.tienda_id);
        comprasPorTienda[id] = (comprasPorTienda[id] ?? 0) + 1;
      }
      const fechaCompra = new Intl.DateTimeFormat('en-CA', {
        timeZone: ZONA,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(String(c.fecha)));
      if (fechaCompra >= inicioMes) gastoMes += numeroONull(c.total) ?? 0;
    }

    // Presupuesto restante del mes (null = el hogar no definió presupuesto)
    const hogar = await supabase
      .from('hogares')
      .select('presupuesto_mensual')
      .eq('id', hogarId)
      .maybeSingle();
    if (hogar.error) throw fallo('hogares', hogar.error);
    const presupuesto = numeroONull(hogar.data?.presupuesto_mensual);
    const presupuestoRestante = presupuesto === null ? null : Math.max(0, presupuesto - gastoMes);

    const referenciaId = elegirTiendaReferencia(tiendas, comprasPorTienda, items, precios);
    const resultado = optimizarLista({
      items,
      tiendas,
      precios,
      promociones,
      limite_tiendas: entrada.limite_tiendas,
      tienda_referencia_id: referenciaId,
      presupuesto_restante: presupuestoRestante,
    });
    return responder(200, resultado);
  } catch (e) {
    if (e instanceof ErrorHttp) return responder(e.estado, { code: e.code });
    console.error('[optimizar-lista] inesperado', e);
    return responder(500, { code: 'error_interno' });
  }
});
