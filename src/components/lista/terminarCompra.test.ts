import { describe, expect, it } from 'vitest';

import {
  armarFila,
  armarItemsRpc,
  esDeCompra,
  leerMonto,
  leerResultadoCompra,
  mensajeErrorTerminar,
  problemaFila,
  productoDeCompra,
  textoAhorro,
  totalCompra,
  totalesPorTienda,
  type ItemBase,
} from './terminarCompra';

function item(p: Partial<ItemBase> = {}): ItemBase {
  return {
    id: 'i1',
    estado: 'comprado',
    sustituto_id: null,
    producto_asignado_id: 'p1',
    producto_preferido_id: null,
    tienda_asignada_id: 't1',
    unidades_a_comprar: 2,
    precio_estimado: 7000,
    promocion_id: 'promo1',
    ...p,
  };
}

describe('esDeCompra y productoDeCompra', () => {
  it('cuenta comprados y sustituidos', () => {
    expect(esDeCompra({ estado: 'comprado' })).toBe(true);
    expect(esDeCompra({ estado: 'sustituido' })).toBe(true);
    expect(esDeCompra({ estado: 'pendiente' })).toBe(false);
    expect(esDeCompra({ estado: 'no_disponible' })).toBe(false);
  });
  it('usa el sustituto si fue sustituido; si no, el asignado y luego el preferido', () => {
    expect(productoDeCompra(item({ estado: 'sustituido', sustituto_id: 'ps' }))).toBe('ps');
    expect(productoDeCompra(item())).toBe('p1');
    expect(productoDeCompra(item({ producto_asignado_id: null, producto_preferido_id: 'pp' }))).toBe('pp');
    expect(productoDeCompra(item({ producto_asignado_id: null }))).toBeNull();
  });
});

describe('armarFila', () => {
  it('sin cambios usa lo estimado (con promoción) y el precio normal de la vista', () => {
    const f = armarFila(item(), 4000);
    expect(f).toMatchObject({ unidades: 2, precioUnitario: 4000, subtotal: 7000, tiendaId: 't1', promocionId: 'promo1' });
  });
  it('si cambia unidades o precio, el subtotal es unidades × precio', () => {
    expect(armarFila(item(), 4000, { unidades: '3' }).subtotal).toBe(12000);
    expect(armarFila(item(), 4000, { precio: '3.500' }).subtotal).toBe(7000);
    expect(armarFila(item(), 4000, { precio: '3.750' }).subtotal).toBe(7500);
  });
  it('un subtotal escrito manda sobre todo', () => {
    expect(armarFila(item(), 4000, { unidades: '3', subtotal: '10000' }).subtotal).toBe(10000);
    expect(armarFila(item(), 4000, { subtotal: '0' }).subtotal).toBe(0);
  });
  it('sustituido: usa el sustituto, calcula unidades × precio y no lleva promoción', () => {
    const f = armarFila(item({ estado: 'sustituido', sustituto_id: 'ps' }), 3000);
    expect(f).toMatchObject({ productoId: 'ps', subtotal: 6000, promocionId: null, sustituido: true });
  });
  it('sin precio ni estimado el subtotal queda sin definir', () => {
    const f = armarFila(item({ precio_estimado: null, tienda_asignada_id: null }), null);
    expect(f.subtotal).toBeNull();
    expect(f.tiendaId).toBeNull();
  });
  it('cambiar la tienda deja de usar lo estimado', () => {
    const f = armarFila(item(), 5000, { tiendaId: 't2' });
    expect(f).toMatchObject({ tiendaId: 't2', subtotal: 10000 });
  });
  it('unidades no enteras o vacías son inválidas', () => {
    expect(armarFila(item(), 4000, { unidades: '1,5' }).unidades).toBeNull();
    expect(armarFila(item(), 4000, { unidades: '' }).unidades).toBeNull();
  });
});

describe('problemaFila y armarItemsRpc', () => {
  it('detecta lo que falta', () => {
    expect(problemaFila(armarFila(item({ producto_asignado_id: null }), 4000))).toMatch(/producto/);
    expect(problemaFila(armarFila(item({ tienda_asignada_id: null }), 4000))).toMatch(/tienda/);
    expect(problemaFila(armarFila(item({ precio_estimado: null }), null))).toMatch(/precio/);
    expect(problemaFila(armarFila(item(), 4000, { unidades: '0' }))).toMatch(/unidades/);
    expect(problemaFila(armarFila(item(), 4000, { subtotal: 'abc' }))).toMatch(/subtotal/);
    expect(problemaFila(armarFila(item(), 4000))).toBeNull();
  });
  it('arma los ítems de la RPC y deja fuera los incompletos', () => {
    const buena = armarFila(item(), 4000);
    const mala = armarFila(item({ id: 'i2', tienda_asignada_id: null }), 4000);
    const { items, fuera } = armarItemsRpc([buena, mala]);
    expect(items).toEqual([
      { producto_id: 'p1', tienda_id: 't1', unidades: 2, precio_unitario: 4000, subtotal: 7000, promocion_id: 'promo1' },
    ]);
    expect(fuera.map((f) => f.itemId)).toEqual(['i2']);
  });
});

describe('totales', () => {
  it('suma por tienda y total, sin contar lo incompleto', () => {
    const filas = [
      armarFila(item({ id: 'a' }), 4000),
      armarFila(item({ id: 'b', tienda_asignada_id: 't2', precio_estimado: 1500 }), 1000),
      armarFila(item({ id: 'c' }), 4000, { subtotal: '1000' }),
      armarFila(item({ id: 'd', tienda_asignada_id: null }), 4000),
    ];
    expect(totalesPorTienda(filas)).toEqual([
      { tiendaId: 't1', subtotal: 8000 },
      { tiendaId: 't2', subtotal: 1500 },
    ]);
    expect(totalCompra(filas)).toBe(9500);
  });
});

describe('leerMonto', () => {
  it('acepta cero y formatos con puntos de miles', () => {
    expect(leerMonto('0')).toBe(0);
    expect(leerMonto('12.500')).toBe(12500);
    expect(leerMonto('')).toBeNull();
    expect(leerMonto('-3')).toBeNull();
  });
});

describe('errores y resultado de la RPC', () => {
  it('traduce los errores conocidos', () => {
    expect(mensajeErrorTerminar('lista_cerrada')).toMatch(/otra persona/);
    expect(mensajeErrorTerminar('lista_no_encontrada')).toMatch(/No encontramos/);
    expect(mensajeErrorTerminar('sin_items')).toMatch(/nada para registrar/);
    expect(mensajeErrorTerminar('item_invalido')).toMatch(/Revisa/);
    expect(mensajeErrorTerminar('no_autenticado')).toMatch(/sesión/);
    expect(mensajeErrorTerminar('otra cosa')).toBeNull();
    expect(mensajeErrorTerminar(undefined)).toBeNull();
  });
  it('lee el resultado y rechaza formas raras', () => {
    expect(leerResultadoCompra({ compras: 2, total: '15000', ahorro: -500, tienda_referencia_id: 't1' })).toEqual({
      compras: 2,
      total: 15000,
      ahorro: -500,
      tienda_referencia_id: 't1',
    });
    expect(leerResultadoCompra({ compras: 1, total: 1, ahorro: 0, tienda_referencia_id: null })?.tienda_referencia_id).toBeNull();
    expect(leerResultadoCompra(null)).toBeNull();
    expect(leerResultadoCompra({ compras: 1 })).toBeNull();
  });
  it('el ahorro se dice con honestidad', () => {
    expect(textoAhorro(3000, true)).toMatch(/^Ahorraste \$3\.000/);
    expect(textoAhorro(-2000, true)).toMatch(/pagaste \$2\.000 más/);
    expect(textoAhorro(0, true)).toMatch(/no hubo ahorro/);
    expect(textoAhorro(0, false)).toMatch(/referencia/);
  });
});
