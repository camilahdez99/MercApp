import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { aResultado, ERROR_GENERAL, mensajeError, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import type {
  EscenarioSalida,
  ResultadoOptimizacion,
} from '../../supabase/functions/_shared/optimizador';

export type { EscenarioSalida, ResultadoOptimizacion };

const NO_DISPONIBLE = 'El optimizador todavía no está disponible. Intenta de nuevo en un momento.';
const SESION_VENCIDA = 'Tu sesión venció. Inicia sesión de nuevo.';

const POR_CODIGO_FUNCION: Record<string, string> = {
  sin_sesion: SESION_VENCIDA,
  sesion_invalida: SESION_VENCIDA,
  lista_vacia: 'Tu lista está vacía. Agrega lo que necesitas e intenta de nuevo.',
  lista_no_encontrada: 'No encontramos tu lista. Puede que alguien del hogar ya la haya cerrado.',
  error_interno: 'No pudimos calcular tu lista en este momento. Intenta de nuevo.',
};

function esObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}

/**
 * Traduce el error de `functions.invoke`. Si la función no está desplegada, el servidor
 * responde 404 sin un `code` nuestro (la app no debe mostrar ese texto interno).
 */
async function mensajeDeFuncion(error: unknown): Promise<string> {
  const e = esObjeto(error) ? error : {};
  if (e.name === 'FunctionsHttpError' && esObjeto(e.context)) {
    const estado = typeof e.context.status === 'number' ? e.context.status : 0;
    let code: string | null = null;
    try {
      const clonar = e.context.clone;
      const respuesta = typeof clonar === 'function' ? (clonar.call(e.context) as Response) : (e.context as unknown as Response);
      const cuerpo: unknown = await respuesta.json();
      if (esObjeto(cuerpo) && typeof cuerpo.code === 'string') code = cuerpo.code;
    } catch {
      // Cuerpo ilegible: se decide solo por el estado.
    }
    if (code && POR_CODIGO_FUNCION[code]) return POR_CODIGO_FUNCION[code];
    if (estado === 401) return SESION_VENCIDA;
    if (estado === 404) return NO_DISPONIBLE;
    return ERROR_GENERAL;
  }
  if (e.name === 'FunctionsRelayError') return 'El servicio no está disponible ahora. Intenta en un momento.';
  return mensajeError(error);
}

function esResultado(x: unknown): x is ResultadoOptimizacion {
  return esObjeto(x) && esObjeto(x.una_tienda) && esObjeto(x.varias_tiendas) && esObjeto(x.referencia);
}

/** Pide a la Edge Function `optimizar-lista` los dos escenarios. Nunca lanza. */
export async function optimizarLista(
  listaId: string,
  limite: number | null = null
): Promise<Resultado<ResultadoOptimizacion>> {
  try {
    const { data, error } = await supabase.functions.invoke('optimizar-lista', {
      body: { lista_id: listaId, limite_tiendas: limite },
    });
    if (error) return { ok: false, error: await mensajeDeFuncion(error) };
    if (!esResultado(data)) return { ok: false, error: ERROR_GENERAL };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: await mensajeDeFuncion(e) };
  }
}

export type EstadoOptimizacion = {
  data: ResultadoOptimizacion | null;
  cargando: boolean;
  error: string | null;
  reintentar: () => void;
};

/** Calcula al enfocar la pantalla (también al volver de registrar un precio) y cuando cambia la lista o el límite. */
export function useOptimizacion(listaId: string | null, limite: number | null): EstadoOptimizacion {
  const [estado, setEstado] = useState<{ clave: string; data: ResultadoOptimizacion | null; error: string | null; enCurso: boolean }>({
    clave: '',
    data: null,
    error: null,
    enCurso: false,
  });
  const ultimoPedido = useRef(0);
  const clave = listaId ? `${listaId}:${limite ?? 'todas'}` : '';

  const calcular = useCallback(async () => {
    if (!listaId) return;
    const pedido = ++ultimoPedido.current;
    setEstado((e) => ({ clave, data: e.clave === clave ? e.data : null, error: null, enCurso: true }));
    const r = await optimizarLista(listaId, limite);
    if (pedido !== ultimoPedido.current) return;
    setEstado({ clave, data: r.ok ? r.data : null, error: r.ok ? null : r.error, enCurso: false });
  }, [listaId, limite, clave]);

  useFocusEffect(
    useCallback(() => {
      void calcular();
    }, [calcular])
  );

  const vigente = estado.clave === clave;
  return {
    data: vigente ? estado.data : null,
    cargando: clave !== '' && (!vigente || estado.enCurso),
    error: vigente ? estado.error : null,
    reintentar: () => {
      void calcular();
    },
  };
}

type Asignacion = {
  producto_asignado_id: string | null;
  tienda_asignada_id: string | null;
  unidades_a_comprar: number | null;
  precio_estimado: number | null;
  promocion_id: string | null;
};

/**
 * Escribe la asignación de un ítem. Si el ítem ya no existe (PGRST116, alguien lo quitó mientras
 * se calculaba) no es un fallo: se ignora y el resto se aplica. Cualquier otro error sí se devuelve.
 */
async function escribirAsignacion(listaId: string, itemId: string, datos: Asignacion): Promise<Resultado<null>> {
  try {
    const { error } = await supabase
      .from('lista_items')
      .update(datos)
      .eq('id', itemId)
      .eq('lista_id', listaId)
      .select('id')
      .single();
    if (error && error.code !== 'PGRST116') return { ok: false, error: mensajeError(error) };
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

/**
 * Aplica un escenario (TRD §2.2 punto 8): escribe lo asignado en cada ítem y la estrategia en la lista.
 * Los ítems que el escenario no pudo cubrir quedan sin asignación, para no dejar datos viejos.
 * `precio_estimado` guarda el costo de la línea (unidades × precio, con promoción), en pesos.
 */
export async function aplicarEscenario(
  listaId: string,
  escenario: EscenarioSalida,
  itemIds: string[]
): Promise<Resultado<{ id: string }>> {
  const lineas = escenario.tiendas.flatMap((t) => t.lineas);
  const asignados = new Set(lineas.map((l) => l.item_id));

  const escrituras = [
    ...lineas.map((l) =>
      escribirAsignacion(listaId, l.item_id, {
        producto_asignado_id: l.producto_id,
        tienda_asignada_id: l.tienda_id,
        unidades_a_comprar: l.unidades_a_comprar,
        precio_estimado: l.costo,
        promocion_id: l.promocion_id,
      })
    ),
    ...itemIds
      .filter((id) => !asignados.has(id))
      .map((id) =>
        escribirAsignacion(listaId, id, {
          producto_asignado_id: null,
          tienda_asignada_id: null,
          unidades_a_comprar: null,
          precio_estimado: null,
          promocion_id: null,
        })
      ),
  ];

  const resultados = await Promise.all(escrituras);
  const fallida = resultados.find((r) => !r.ok);
  if (fallida && !fallida.ok) return { ok: false, error: fallida.error };

  return aResultado(
    supabase.from('listas').update({ estrategia: escenario.tipo }).eq('id', listaId).select('id').single()
  );
}
