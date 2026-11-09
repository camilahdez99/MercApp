import { useConsulta } from '@/hooks/useConsulta';
import { useProducto, type ProductoConGrupo } from '@/hooks/useProductos';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Grupo, PrecioActual } from '@/types/dominio';

const SELECCION_PRODUCTO = '*, grupos_equivalencia(nombre, tipo_medida, categoria_id)';
const LIMITE_RESULTADOS = 30;

/** Precio vigente de un producto en una tienda, con tienda y producto embebidos. */
export type Oferta = PrecioActual & {
  tiendas: { nombre: string; activa: boolean } | null;
  productos: { nombre: string; marca: string | null } | null;
};

function patron(texto: string): string {
  return `%${texto.replace(/[%_,]/g, ' ')}%`;
}

/** Busca grupos y productos del hogar por nombre. Sin texto, muestra los primeros. */
export function useBuscarComparador(busqueda: string) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const texto = busqueda.trim();

  const grupos = useConsulta<Grupo[]>(hogarId && `cmp-grupos:${hogarId}:${texto}`, () => {
    let q = supabase.from('grupos_equivalencia').select('*').eq('hogar_id', hogarId!);
    if (texto) q = q.ilike('nombre', patron(texto));
    return q.order('nombre').limit(LIMITE_RESULTADOS);
  });
  const productos = useConsulta<ProductoConGrupo[]>(hogarId && `cmp-productos:${hogarId}:${texto}`, () => {
    let q = supabase.from('productos').select(SELECCION_PRODUCTO).eq('hogar_id', hogarId!);
    if (texto) q = q.ilike('nombre', patron(texto));
    return q.order('nombre').limit(LIMITE_RESULTADOS);
  });

  return {
    grupos: grupos.data ?? [],
    productos: productos.data ?? [],
    cargando: grupos.cargando || productos.cargando,
    refrescando: grupos.refrescando || productos.refrescando,
    error: grupos.error ?? productos.error,
    refrescar: async () => {
      await Promise.all([grupos.refrescar(), productos.refrescar()]);
    },
  };
}

/** Precios vigentes de todos los productos de un grupo, en todas las tiendas. */
export function useOfertasGrupo(grupoId: string | undefined) {
  const { hogarActivo } = useAuth();
  const hogarId = hogarActivo?.id ?? null;
  const consulta = useConsulta<Oferta[]>(hogarId && grupoId ? `cmp-ofertas-grupo:${hogarId}:${grupoId}` : null, () =>
    supabase
      .from('v_precio_actual')
      .select('*, tiendas(nombre, activa), productos(nombre, marca)')
      .eq('hogar_id', hogarId!)
      .eq('grupo_id', grupoId!)
      .order('precio_unidad_base')
      .returns<Oferta[]>()
  );
  return { ...consulta, ofertas: consulta.data ?? [] };
}

/**
 * Comparador de un producto. Las ofertas del producto salen de las de su grupo,
 * así con una sola lectura también se puede sugerir una alternativa más barata.
 */
export function useComparacionProducto(productoId: string | undefined) {
  const producto = useProducto(productoId);
  const grupo = useOfertasGrupo(producto.data?.grupo_id);
  return {
    producto: producto.data,
    ofertasGrupo: grupo.ofertas,
    cargando: producto.cargando || grupo.cargando,
    refrescando: producto.refrescando || grupo.refrescando,
    error: producto.error ?? grupo.error,
    refrescar: async () => {
      await Promise.all([producto.refrescar(), grupo.refrescar()]);
    },
  };
}
