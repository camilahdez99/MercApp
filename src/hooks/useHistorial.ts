import { useConsulta } from '@/hooks/useConsulta';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Tables } from '@/types/database.types';

export type ResumenHistorial = Tables<'v_historial_resumen'>;
export type PuntoPrecio = { valor: number; fecha: string };

/**
 * Resumen del historial de un producto en cada tienda (v_historial_resumen).
 * La vista ya calcula anterior, mínimo, máximo, promedio, último cambio y variación,
 * con la regla de "anterior = último precio distinto". No trae hogar_id: el producto
 * ya se leyó filtrado por hogar en la pantalla, y RLS cubre el resto.
 */
export function useResumenesProducto(productoId: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<ResumenHistorial[]>(
    hogarId && productoId ? `historial-resumen:${hogarId}:${productoId}` : null,
    () => supabase.from('v_historial_resumen').select('*').eq('producto_id', productoId!)
  );
  return { ...consulta, resumenes: consulta.data ?? [] };
}

/** Todos los precios registrados de un producto en una tienda, del más viejo al más nuevo. */
export function useSerieHistorial(productoId: string | undefined, tiendaId: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<PuntoPrecio[]>(
    hogarId && productoId && tiendaId ? `historial-serie:${hogarId}:${productoId}:${tiendaId}` : null,
    () =>
      supabase
        .from('precios')
        .select('valor, fecha')
        .eq('producto_id', productoId!)
        .eq('tienda_id', tiendaId!)
        .order('fecha', { ascending: true })
  );
  return { ...consulta, serie: consulta.data ?? [] };
}
