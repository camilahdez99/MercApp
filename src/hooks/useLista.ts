import { useEffect, useRef } from 'react';

import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, ERROR_GENERAL, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Unidad } from '@/types/database.types';
import type { Tables } from '@/types/database.types';

export type Lista = Tables<'listas'>;

/** Producto que el usuario prefiere para una necesidad (marca y presentación). */
export type ProductoPreferido = {
  nombre: string;
  marca: string | null;
  cantidad: number;
  unidad: string;
};

/** Una necesidad de la lista ("Arroz blanco – 2 kg") con los datos de su grupo. */
export type ItemLista = Tables<'lista_items'> & {
  grupos_equivalencia: { nombre: string; tipo_medida: string } | null;
  producto_preferido: ProductoPreferido | null;
  /** Lo que dejó el escenario elegido en "Optimizar"; null si la lista no tiene escenario aplicado. */
  producto_asignado: ProductoPreferido | null;
  tienda_asignada: { nombre: string } | null;
  /** Promoción que aplicó el optimizador (para el chip de la tarjeta). */
  promocion: { tipo: string; valor: number | null; cantidad_requerida: number | null } | null;
  /** Producto con el que se sustituyó (estado 'sustituido'). */
  sustituto: ProductoPreferido | null;
  /** Quién hizo el último cambio. */
  actualizador: { nombre: string } | null;
};

export type EstadoItem = 'pendiente' | 'comprado' | 'no_disponible' | 'sustituido';

export type ListaConItems = Lista & { lista_items: ItemLista[] };

/** Lo que el usuario decide al agregar o editar una necesidad. */
export type DatosItemLista = {
  grupo_id: string;
  cantidad: number;
  unidad: Unidad | null; // null = empaques
  producto_preferido_id: string | null;
};

const SELECCION =
  '*, lista_items(*, grupos_equivalencia(nombre, tipo_medida), ' +
  'producto_preferido:productos!lista_items_producto_preferido_id_fkey(nombre, marca, cantidad, unidad), ' +
  'producto_asignado:productos!lista_items_producto_asignado_id_fkey(nombre, marca, cantidad, unidad), ' +
  'tienda_asignada:tiendas!lista_items_tienda_asignada_id_fkey(nombre), ' +
  'promocion:promociones(tipo, valor, cantidad_requerida), ' +
  'sustituto:productos!lista_items_sustituto_id_fkey(nombre, marca, cantidad, unidad), ' +
  'actualizador:perfiles!lista_items_actualizado_por_fkey(nombre))';

/** Espera tras un evento de Realtime antes de recargar (varios cambios seguidos = una sola recarga). */
const ESPERA_REALTIME_MS = 300;

/** Lista activa del hogar con sus ítems. lista === null: todavía no hay (se crea con el primer ítem). */
export function useLista() {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<ListaConItems[]>(hogarId && `lista-activa:${hogarId}`, () =>
    supabase
      .from('listas')
      .select(SELECCION)
      .eq('hogar_id', hogarId!)
      .eq('estado', 'activa')
      .order('creada_en', { ascending: false })
      .limit(1)
      .returns<ListaConItems[]>()
  );
  const lista = consulta.data?.[0] ?? null;
  const listaId = lista?.id ?? null;

  // Lista compartida: ante cualquier cambio de la lista o de sus ítems se vuelve a leer todo
  // (los DELETE no traen las columnas del filtro, así que no se parcha el estado). La recarga
  // es de useConsulta: con datos en pantalla no muestra el spinner de carga completa.
  const refrescarRef = useRef(consulta.refrescar);
  refrescarRef.current = consulta.refrescar;
  useEffect(() => {
    if (!hogarId) return;
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    const alCambiar = () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        temporizador = null;
        void refrescarRef.current();
      }, ESPERA_REALTIME_MS);
    };
    // Nombre único por suscripción: la lista puede estar montada en dos pantallas a la vez.
    let canal = supabase
      .channel(`lista:${hogarId}:${listaId ?? 'nueva'}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listas', filter: `hogar_id=eq.${hogarId}` }, alCambiar);
    if (listaId) {
      canal = canal.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lista_items', filter: `lista_id=eq.${listaId}` },
        alCambiar
      );
    }
    canal.subscribe();
    return () => {
      if (temporizador) clearTimeout(temporizador);
      void supabase.removeChannel(canal);
    };
  }, [hogarId, listaId]);

  const items = [...(lista?.lista_items ?? [])].sort((a, b) =>
    (a.grupos_equivalencia?.nombre ?? '').localeCompare(b.grupos_equivalencia?.nombre ?? '', 'es')
  );
  return { ...consulta, lista, items };
}

/** Agrega una necesidad. Si no hay lista activa, la crea justo antes (nunca queda una lista vacía por abrir la pantalla). */
export async function agregarItem(
  hogarId: string,
  listaId: string | null,
  datos: DatosItemLista
): Promise<Resultado<{ id: string }>> {
  let destino = listaId;
  let creada = false;
  if (!destino) {
    const l = await aResultado<Lista>(supabase.from('listas').insert({ hogar_id: hogarId }).select().single());
    if (!l.ok) return { ok: false, error: l.error };
    destino = l.data.id;
    creada = true;
  }
  const r = await aResultado<{ id: string }>(
    supabase.from('lista_items').insert({ ...datos, lista_id: destino }).select('id').single()
  );
  if (!r.ok && creada) {
    // No dejar una lista vacía si el primer ítem falló (se ignora si este borrado también falla).
    await aResultado(supabase.from('listas').delete().eq('id', destino).select('id').single(), ERROR_GENERAL);
  }
  return r;
}

/**
 * Guarda los cambios de una necesidad. Si cambia el grupo, la cantidad, la unidad o el preferido,
 * lo que dejó el optimizador deja de valer y se borra (el ítem queda sin asignar).
 */
export function actualizarItem(
  anterior: ItemLista,
  cambios: DatosItemLista
): Promise<Resultado<{ id: string }>> {
  const cambio =
    anterior.grupo_id !== cambios.grupo_id ||
    anterior.cantidad !== cambios.cantidad ||
    anterior.unidad !== cambios.unidad ||
    anterior.producto_preferido_id !== cambios.producto_preferido_id;
  const limpiar = cambio
    ? {
        producto_asignado_id: null,
        tienda_asignada_id: null,
        unidades_a_comprar: null,
        precio_estimado: null,
        promocion_id: null,
      }
    : {};
  return aResultado(
    supabase.from('lista_items').update({ ...cambios, ...limpiar }).eq('id', anterior.id).select('id').single()
  );
}

/**
 * Empieza de cero: cierra la lista activa sin borrarla y el próximo ítem crea una nueva.
 * Cierra todas las activas del hogar porque nada impide que haya más de una, y si quedara otra aparecería.
 */
export function cerrarListaActiva(hogarId: string): Promise<Resultado<{ id: string }[]>> {
  return aResultado(
    supabase.from('listas').update({ estado: 'cerrada' }).eq('hogar_id', hogarId).eq('estado', 'activa').select('id')
  );
}

export function eliminarItem(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('lista_items').delete().eq('id', id).select('id').single());
}

/**
 * Marca un ítem como pendiente, comprado, no disponible o sustituido.
 * 'sustituido' exige el producto con el que se sustituyó; los demás estados lo limpian.
 */
export function cambiarEstadoItem(
  id: string,
  estado: EstadoItem,
  sustitutoId: string | null = null
): Promise<Resultado<{ id: string }>> {
  if (estado === 'sustituido' && !sustitutoId) return Promise.resolve({ ok: false, error: ERROR_GENERAL });
  return aResultado(
    supabase
      .from('lista_items')
      .update({ estado, sustituto_id: estado === 'sustituido' ? sustitutoId : null })
      .eq('id', id)
      .select('id')
      .single()
  );
}
