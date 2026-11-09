import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { DatosProducto, Producto } from '@/types/dominio';

const SELECCION = '*, grupos_equivalencia(nombre, tipo_medida, categoria_id)';

/** Producto con los datos de su grupo (de ahí salen el tipo de medida y la categoría). */
export type ProductoConGrupo = Producto & {
  grupos_equivalencia: { nombre: string; tipo_medida: string; categoria_id: string | null };
};

export function useProductos({ grupoId, busqueda }: { grupoId?: string; busqueda?: string } = {}) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const texto = busqueda?.trim() ?? '';
  const consulta = useConsulta<ProductoConGrupo[]>(hogarId && `productos:${hogarId}:${grupoId ?? ''}:${texto}`, () => {
    let q = supabase.from('productos').select(SELECCION).eq('hogar_id', hogarId!);
    if (grupoId) q = q.eq('grupo_id', grupoId);
    if (texto) q = q.ilike('nombre', `%${texto.replace(/[%_,]/g, ' ')}%`);
    return q.order('nombre');
  });
  return { ...consulta, productos: consulta.data ?? [] };
}

export function useProducto(id: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  // data === null, sin error y sin cargando: el producto no existe o ya se borró.
  return useConsulta<ProductoConGrupo>(id && hogarId ? `producto:${hogarId}:${id}` : null, () =>
    supabase.from('productos').select(SELECCION).eq('id', id!).eq('hogar_id', hogarId!).maybeSingle()
  );
}

export function crearProducto(hogarId: string, datos: DatosProducto): Promise<Resultado<Producto>> {
  return aResultado(supabase.from('productos').insert({ ...datos, hogar_id: hogarId }).select().single());
}
export function actualizarProducto(id: string, cambios: Partial<DatosProducto>): Promise<Resultado<Producto>> {
  return aResultado(supabase.from('productos').update(cambios).eq('id', id).select().single());
}
export function eliminarProducto(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('productos').delete().eq('id', id).select('id').single());
}
