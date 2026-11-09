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
};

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
  'producto_preferido:productos!lista_items_producto_preferido_id_fkey(nombre, marca, cantidad, unidad))';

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

export function actualizarItem(id: string, cambios: DatosItemLista): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('lista_items').update(cambios).eq('id', id).select('id').single());
}

export function eliminarItem(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('lista_items').delete().eq('id', id).select('id').single());
}
