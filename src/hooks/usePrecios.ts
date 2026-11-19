import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Json, Tables } from '@/types/database.types';

/** Precio vigente de un producto en cada tienda, con la tienda embebida. */
export function usePreciosProducto(productoId: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta(hogarId && productoId ? `precios-producto:${hogarId}:${productoId}` : null, () =>
    supabase
      .from('v_precio_actual')
      .select('*, tiendas(nombre, activa)')
      .eq('hogar_id', hogarId!)
      .eq('producto_id', productoId!)
      .order('precio_unidad_base')
  );
  return { ...consulta, precios: consulta.data ?? [] };
}

/** Precio vigente de cada producto en una tienda, con el producto embebido. */
export function usePreciosTienda(tiendaId: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta(hogarId && tiendaId ? `precios-tienda:${hogarId}:${tiendaId}` : null, () =>
    supabase
      .from('v_precio_actual')
      .select('*, productos(nombre, marca)')
      .eq('hogar_id', hogarId!)
      .eq('tienda_id', tiendaId!)
  );
  return { ...consulta, precios: consulta.data ?? [] };
}

type PrecioManual = { productoId: string; tiendaId: string; valor: number; fecha?: string };

/** El historial es inmutable: solo se inserta, nunca se actualiza ni se borra. */
export function registrarPrecioManual({
  productoId,
  tiendaId,
  valor,
  fecha,
}: PrecioManual): Promise<Resultado<Tables<'precios'>>> {
  return aResultado(
    supabase
      .from('precios')
      .insert({
        producto_id: productoId,
        tienda_id: tiendaId,
        valor,
        origen: 'manual',
        ...(fecha ? { fecha } : {}),
      })
      .select()
      .single()
  );
}

type PrecioFoto = PrecioManual & {
  fotoPath: string;
  /** Lectura cruda de la IA + modelo; null si la IA falló y se capturó a mano. */
  lecturaIa: Json | null;
  confianzaIa: Json | null;
};

/** Precio registrado desde una foto (origen 'foto' exige foto_path). */
export function registrarPrecioFoto({
  productoId,
  tiendaId,
  valor,
  fecha,
  fotoPath,
  lecturaIa,
  confianzaIa,
}: PrecioFoto): Promise<Resultado<Tables<'precios'>>> {
  return aResultado(
    supabase
      .from('precios')
      .insert({
        producto_id: productoId,
        tienda_id: tiendaId,
        valor,
        origen: 'foto',
        foto_path: fotoPath,
        lectura_ia: lecturaIa,
        confianza_ia: confianzaIa,
        ...(fecha ? { fecha } : {}),
      })
      .select()
      .single()
  );
}
