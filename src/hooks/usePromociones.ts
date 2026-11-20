import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import { hoyBogota, type DatosPromo } from '@/lib/promociones';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Tables } from '@/types/database.types';

/** Promoción con su tienda y su producto embebidos. */
export type PromoDetalle = Tables<'promociones'> & {
  tiendas: { nombre: string } | null;
  productos: { nombre: string; marca: string | null } | null;
};

const SELECCION = '*, tiendas!inner(nombre, hogar_id), productos(nombre, marca)';

type Filtro = { productoId?: string; tiendaId?: string };

/**
 * Promociones vigentes hoy del hogar activo (vista `v_promociones_vigentes`, que ya usa la fecha de Bogotá).
 * `promociones` no tiene hogar_id: se filtra por el de la tienda.
 */
export function usePromocionesVigentes({ productoId, tiendaId }: Filtro = {}) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<PromoDetalle[]>(
    hogarId && `promos-vigentes:${hogarId}:${productoId ?? ''}:${tiendaId ?? ''}`,
    () => {
      let q = supabase
        .from('v_promociones_vigentes')
        .select(SELECCION)
        .eq('tiendas.hogar_id', hogarId!);
      if (productoId) q = q.eq('producto_id', productoId);
      if (tiendaId) q = q.eq('tienda_id', tiendaId);
      return q.order('fin').returns<PromoDetalle[]>();
    }
  );
  return { ...consulta, promos: consulta.data ?? [] };
}

/** Promociones que empiezan después de hoy. */
function useProximas() {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const hoy = hoyBogota();
  const consulta = useConsulta<PromoDetalle[]>(hogarId && `promos-proximas:${hogarId}:${hoy}`, () =>
    supabase
      .from('promociones')
      .select(SELECCION)
      .eq('tiendas.hogar_id', hogarId!)
      .gt('inicio', hoy)
      .order('inicio')
      .returns<PromoDetalle[]>()
  );
  return { ...consulta, promos: consulta.data ?? [] };
}

/** Lista de promociones: las de hoy y las que vienen. */
export function usePromociones() {
  const vigentes = usePromocionesVigentes();
  const proximas = useProximas();
  return {
    vigentes: vigentes.promos,
    proximas: proximas.promos,
    cargando: vigentes.cargando || proximas.cargando,
    refrescando: vigentes.refrescando || proximas.refrescando,
    error: vigentes.error ?? proximas.error,
    refrescar: async () => {
      await Promise.all([vigentes.refrescar(), proximas.refrescar()]);
    },
  };
}

export function crearPromocion(d: DatosPromo): Promise<Resultado<Tables<'promociones'>>> {
  return aResultado(
    supabase
      .from('promociones')
      .insert({
        producto_id: d.productoId,
        tienda_id: d.tiendaId,
        tipo: d.tipo,
        valor: d.valor,
        cantidad_requerida: d.cantidadRequerida,
        descripcion: d.descripcion,
        inicio: d.inicio,
        fin: d.fin,
      })
      .select()
      .single()
  );
}

export function borrarPromocion(id: string): Promise<Resultado<{ id: string }>> {
  return aResultado(supabase.from('promociones').delete().eq('id', id).select('id').single());
}
