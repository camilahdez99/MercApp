// Lógica pura de promociones: texto, fechas y validación del formulario.
// Los CHECK de la tabla `promociones` (scripts/02_tablas.sql) se respetan tal cual.
import { formatearPrecio } from '@/lib/formato';
import { LIMITES, parsearNumero, validarPromocion, validarTexto } from '@/lib/validacion';

export type TipoPromo = '2x1' | 'descuento_pct' | 'precio_fijo' | 'n_por_valor';

export const TIPOS_PROMO: { tipo: TipoPromo; etiqueta: string; ayuda: string }[] = [
  { tipo: '2x1', etiqueta: '2x1', ayuda: 'Llevas 2 y pagas 1.' },
  { tipo: 'descuento_pct', etiqueta: '% de descuento', ayuda: 'Un porcentaje menos en el precio.' },
  { tipo: 'precio_fijo', etiqueta: 'Precio especial', ayuda: 'Cada unidad queda a un precio fijo.' },
  { tipo: 'n_por_valor', etiqueta: 'Varias por un precio', ayuda: 'Por ejemplo, 3 por $9.000.' },
];

export type PromoTexto = { tipo: string; valor: number | null; cantidad_requerida: number | null };

/** "2x1", "15 % de descuento", "a $4.500", "3 por $9.000". */
export function textoPromo(p: PromoTexto): string {
  switch (p.tipo) {
    case '2x1':
      return '2x1';
    case 'descuento_pct':
      return p.valor == null ? 'Descuento' : `${String(p.valor).replace('.', ',')} % de descuento`;
    case 'precio_fijo':
      return p.valor == null ? 'Precio especial' : `a ${formatearPrecio(p.valor)}`;
    case 'n_por_valor':
      return p.valor == null || p.cantidad_requerida == null
        ? 'Varias por un precio'
        : `${p.cantidad_requerida} por ${formatearPrecio(p.valor)}`;
    default:
      return 'Promoción';
  }
}

/** Fecha de hoy en Colombia (UTC-5, sin horario de verano) como aaaa-mm-dd. */
export function hoyBogota(ahora: Date = new Date()): string {
  return new Date(ahora.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

/** aaaa-mm-dd -> dd/mm/aaaa. */
export function isoADma(iso: string): string {
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : '';
}

/** dd/mm/aaaa -> aaaa-mm-dd, o null si no es una fecha real. */
export function dmaAIso(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const anio = Number(m[3]);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  if (f.getUTCFullYear() !== anio || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== dia || anio < 2000) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export type EntradaPromo = {
  tiendaId: string | null;
  productoId: string | null;
  tipo: TipoPromo | null;
  /** Texto tal como se escribe: "15", "4.500". */
  valor: string;
  cantidad: string;
  descripcion: string;
  /** dd/mm/aaaa */
  inicio: string;
  fin: string;
};

export type DatosPromo = {
  tiendaId: string;
  productoId: string;
  tipo: TipoPromo;
  valor: number | null;
  cantidadRequerida: number | null;
  descripcion: string | null;
  inicio: string;
  fin: string;
};

export type ErroresPromo = Partial<
  Record<'tienda' | 'producto' | 'tipo' | 'valor' | 'cantidad' | 'inicio' | 'fin' | 'descripcion', string>
>;

/** "15" -> 15 · "4.500" -> 4500 · "12,5" -> 12.5 · inválido -> null. El punto es de miles. */
export function leerNumero(texto: string): number | null {
  return parsearNumero(texto);
}

export function validarPromo(
  e: EntradaPromo
): { ok: true; datos: DatosPromo } | { ok: false; errores: ErroresPromo } {
  const errores: ErroresPromo = {};
  if (!e.tiendaId) errores.tienda = 'Elige la tienda donde está la promoción.';
  if (!e.productoId) errores.producto = 'Busca y elige el producto.';
  if (!e.tipo) errores.tipo = 'Elige qué tipo de promoción es.';

  let valor: number | null = null;
  let cantidad: number | null = null;

  if (e.tipo === 'descuento_pct') {
    valor = leerNumero(e.valor);
    if (valor === null || valor <= 0 || valor >= 100)
      errores.valor = 'Escribe un porcentaje mayor que 0 y menor que 100.';
  } else if (e.tipo === 'precio_fijo') {
    valor = leerNumero(e.valor);
    if (valor === null || valor <= 0) errores.valor = 'Escribe un precio mayor que cero.';
  } else if (e.tipo === 'n_por_valor') {
    valor = leerNumero(e.valor);
    if (valor === null || valor <= 0) errores.valor = 'Escribe el precio total, mayor que cero.';
    const c = /^\d+$/.test(e.cantidad.trim()) ? Number(e.cantidad.trim()) : null;
    if (c === null || c < 2) errores.cantidad = 'Escribe cuántas unidades hay que llevar (2 o más).';
    else cantidad = c;
  }

  if (!errores.valor && !errores.cantidad && e.tipo) {
    const msg = validarPromocion({
      tipo: e.tipo,
      valor,
      cantidad_requerida: cantidad,
      inicio: '0000-01-01',
      fin: '9999-12-31',
    });
    if (msg) errores[e.tipo === 'n_por_valor' && cantidad === null ? 'cantidad' : 'valor'] = msg;
  }

  const errDesc = validarTexto(e.descripcion, { campo: 'el detalle', max: LIMITES.descripcionPromo });
  if (errDesc) errores.descripcion = errDesc;

  const inicio = dmaAIso(e.inicio);
  const fin = dmaAIso(e.fin);
  const formatoFecha = 'Escribe la fecha así: día/mes/año, por ejemplo 25/03/2026.';
  if (!inicio) errores.inicio = formatoFecha;
  if (!fin) errores.fin = formatoFecha;
  else if (inicio && fin < inicio) errores.fin = 'La promoción no puede terminar antes de empezar.';

  if (Object.keys(errores).length > 0 || !e.tiendaId || !e.productoId || !e.tipo || !inicio || !fin)
    return { ok: false, errores };

  const descripcion = e.descripcion.trim();
  return {
    ok: true,
    datos: {
      tiendaId: e.tiendaId,
      productoId: e.productoId,
      tipo: e.tipo,
      valor: e.tipo === '2x1' ? null : valor,
      cantidadRequerida: e.tipo === 'n_por_valor' ? cantidad : null,
      descripcion: descripcion || null,
      inicio,
      fin,
    },
  };
}

/** Vigencia para listas: "Hasta el 30/11/2026" o "Del 01/12/2026 al 10/12/2026". */
export function textoVigencia(p: { inicio: string; fin: string }, hoy: string): string {
  return p.inicio > hoy ? `Del ${isoADma(p.inicio)} al ${isoADma(p.fin)}` : `Hasta el ${isoADma(p.fin)}`;
}

/** Primera promo de la lista para un producto en una tienda, si hay. */
export function promoDe<T extends { producto_id: string | null; tienda_id: string | null }>(
  promos: T[],
  productoId: string | null | undefined,
  tiendaId: string | null | undefined
): T | null {
  if (!productoId || !tiendaId) return null;
  return promos.find((p) => p.producto_id === productoId && p.tienda_id === tiendaId) ?? null;
}
