import { describe, expect, it } from 'vitest';

import { textoPromo } from './promo';

describe('textoPromo', () => {
  it('2x1', () => {
    expect(textoPromo({ tipo: '2x1', valor: null, cantidad_requerida: null })).toBe('2x1');
  });
  it('descuento en porcentaje', () => {
    expect(textoPromo({ tipo: 'descuento_pct', valor: 15, cantidad_requerida: null })).toBe('15 % de descuento');
    expect(textoPromo({ tipo: 'descuento_pct', valor: 12.5, cantidad_requerida: null })).toBe('12,5 % de descuento');
  });
  it('precio fijo', () => {
    expect(textoPromo({ tipo: 'precio_fijo', valor: 4500, cantidad_requerida: null })).toBe('a $4.500');
  });
  it('n por valor', () => {
    expect(textoPromo({ tipo: 'n_por_valor', valor: 9000, cantidad_requerida: 3 })).toBe('3 por $9.000');
  });
  it('sin datos suficientes o tipo desconocido no da texto', () => {
    expect(textoPromo(null)).toBeNull();
    expect(textoPromo({ tipo: 'descuento_pct', valor: null, cantidad_requerida: null })).toBeNull();
    expect(textoPromo({ tipo: 'n_por_valor', valor: 9000, cantidad_requerida: null })).toBeNull();
    expect(textoPromo({ tipo: 'otro', valor: 1, cantidad_requerida: null })).toBeNull();
  });
});
