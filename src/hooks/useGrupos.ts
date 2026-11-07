import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Categoria } from '@/types/database.types';
import type { DatosGrupo, Grupo } from '@/types/dominio';

export function useGrupos() {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<Grupo[]>(hogarId && `grupos:${hogarId}`, () =>
    supabase.from('grupos_equivalencia').select('*').eq('hogar_id', hogarId!).order('nombre')
  );
  return { ...consulta, grupos: consulta.data ?? [] };
}

/** Las categorías son globales: no se filtran por hogar. */
export function useCategorias() {
  const consulta = useConsulta<Categoria[]>('categorias', () =>
    supabase.from('categorias').select('*').order('nombre')
  );
  return { ...consulta, categorias: consulta.data ?? [] };
}

export function crearGrupo(hogarId: string, datos: DatosGrupo): Promise<Resultado<Grupo>> {
  return aResultado(supabase.from('grupos_equivalencia').insert({ ...datos, hogar_id: hogarId }).select().single());
}
export function actualizarGrupo(id: string, cambios: Partial<DatosGrupo>): Promise<Resultado<Grupo>> {
  return aResultado(supabase.from('grupos_equivalencia').update(cambios).eq('id', id).select().single());
}
export function eliminarGrupo(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('grupos_equivalencia').delete().eq('id', id).select('id').single());
}
