import { useConsulta } from '@/hooks/useConsulta';
import { aResultado, type Resultado } from '@/lib/errores';
import {
  mesActualBogota,
  rellenarMeses,
  ultimosMeses,
  type DatoMes,
  type FilaMes,
} from '@/lib/estadisticas';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Tables } from '@/types/database.types';

const MESES_GRAFICA = 6;

/**
 * Gasto, ahorro y compras por mes del hogar activo (v_estadisticas_mes), con los últimos 6 meses
 * completos (los meses sin compras en 0). El presupuesto sale del hogar activo en memoria,
 * que se refresca al guardarlo.
 */
export function useEstadisticas() {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const mesActual = mesActualBogota();
  const meses = ultimosMeses(MESES_GRAFICA, mesActual);
  const consulta = useConsulta<FilaMes[]>(
    hogarId && `estadisticas:${hogarId}:${meses[0]}`,
    () =>
      supabase
        .from('v_estadisticas_mes')
        .select('mes, gasto_total, ahorro_total, num_compras')
        .eq('hogar_id', hogarId!)
        .gte('mes', meses[0])
        .order('mes')
  );
  const datos: DatoMes[] = rellenarMeses(consulta.data ?? [], meses);
  const actual = datos[datos.length - 1];
  return {
    ...consulta,
    mesActual,
    meses: datos,
    actual,
    presupuesto: hogarActivo?.presupuesto_mensual ?? null,
  };
}

export type CompraReciente = Pick<Tables<'compras'>, 'id' | 'fecha' | 'total' | 'ahorro'> & {
  tiendas: { nombre: string } | null;
};

/** Últimas compras registradas del hogar activo. */
export function useComprasRecientes(limite = 10) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<CompraReciente[]>(hogarId && `compras-recientes:${hogarId}:${limite}`, () =>
    supabase
      .from('compras')
      .select('id, fecha, total, ahorro, tiendas(nombre)')
      .eq('hogar_id', hogarId!)
      .order('fecha', { ascending: false })
      .limit(limite)
      .returns<CompraReciente[]>()
  );
  return { ...consulta, compras: consulta.data ?? [] };
}

/** Guarda el presupuesto del hogar (null = quitarlo). Solo el admin puede (RLS). */
export function actualizarPresupuesto(
  hogarId: string,
  valor: number | null
): Promise<Resultado<{ id: string; presupuesto_mensual: number | null }>> {
  return aResultado(
    supabase
      .from('hogares')
      .update({ presupuesto_mensual: valor })
      .eq('id', hogarId)
      .select('id, presupuesto_mensual')
      .single()
  );
}
