import type { Tables, TablesInsert } from '@/types/database.types';
export type Tienda = Tables<'tiendas'>;
export type DatosTienda = Omit<TablesInsert<'tiendas'>, 'id' | 'hogar_id' | 'creado_en'>;
export type Producto = Tables<'productos'>;
export type DatosProducto = Omit<TablesInsert<'productos'>, 'id' | 'hogar_id' | 'creado_en'>;
export type Grupo = Tables<'grupos_equivalencia'>;
export type DatosGrupo = Omit<TablesInsert<'grupos_equivalencia'>, 'id' | 'hogar_id' | 'creado_en'>;
export type PrecioActual = Tables<'v_precio_actual'>;
