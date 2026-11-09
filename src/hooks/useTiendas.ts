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
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  // data === null, sin error y sin cargando: la tienda no existe o ya se borró.
  return useConsulta<Tienda>(id && hogarId ? `tienda:${hogarId}:${id}` : null, () =>
    supabase.from('tiendas').select('*').eq('id', id!).eq('hogar_id', hogarId!).maybeSingle()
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
