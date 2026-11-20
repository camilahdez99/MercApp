import { describe, expect, it } from 'vitest';

import {
  dmaAIso,
  hoyBogota,
  promoDe,
  textoPromo,
  textoVigencia,
  validarPromo,
  type EntradaPromo,
} from '@/lib/promociones';

const base: EntradaPromo = {
  tiendaId: 't1',
  productoId: 'p1',
  tipo: '2x1',
  valor: '',
  cantidad: '',
  descripcion: '',
  inicio: '01/12/2026',
  fin: '10/12/2026',
};

describe('textoPromo', () => {
  it('describe cada tipo', () => {
    expect(textoPromo({ tipo: '2x1', valor: null, cantidad_requerida: null })).toBe('2x1');
    expect(textoPromo({ tipo: 'descuento_pct', valor: 15, cantidad_requerida: null })).toBe('15 % de descuento');
    expect(textoPromo({ tipo: 'descuento_pct', valor: 12.5, cantidad_requerida: null })).toBe('12,5 % de descuento');
    expect(textoPromo({ tipo: 'precio_fijo', valor: 4500, cantidad_requerida: null })).toBe('a $4.500');
    expect(textoPromo({ tipo: 'n_por_valor', valor: 9000, cantidad_requerida: 3 })).toBe('3 por $9.000');
  });
});

describe('fechas', () => {
  it('hoyBogota usa UTC-5', () => {
    expect(hoyBogota(new Date('2026-11-20T03:00:00Z'))).toBe('2026-11-19');
    expect(hoyBogota(new Date('2026-11-20T05:00:00Z'))).toBe('2026-11-20');
  });
  it('dmaAIso valida', () => {
    expect(dmaAIso('05/03/2026')).toBe('2026-03-05');
    expect(dmaAIso('31/02/2026')).toBeNull();
    expect(dmaAIso('5/3/2026')).toBeNull();
  });
  it('textoVigencia', () => {
    expect(textoVigencia({ inicio: '2026-11-01', fin: '2026-11-30' }, '2026-11-19')).toBe('Hasta el 30/11/2026');
    expect(textoVigencia({ inicio: '2026-12-01', fin: '2026-12-10' }, '2026-11-19')).toBe(
      'Del 01/12/2026 al 10/12/2026'
    );
  });
});

describe('validarPromo', () => {
  it('2x1 válido no lleva valor ni cantidad aunque se hayan escrito', () => {
    const r = validarPromo({ ...base, valor: '50', cantidad: '3' });
    expect(r.ok && r.datos.valor).toBeNull();
    expect(r.ok && r.datos.cantidadRequerida).toBeNull();
    expect(r.ok && r.datos.inicio).toBe('2026-12-01');
  });
  it('pide tienda, producto y tipo', () => {
    const r = validarPromo({ ...base, tiendaId: null, productoId: null, tipo: null });
    expect(!r.ok && Object.keys(r.errores).sort()).toEqual(['producto', 'tienda', 'tipo']);
  });
  it('descuento entre 0 y 100 sin incluirlos', () => {
    for (const v of ['0', '100', '120', '', 'abc'])
      expect(validarPromo({ ...base, tipo: 'descuento_pct', valor: v }).ok).toBe(false);
    const r = validarPromo({ ...base, tipo: 'descuento_pct', valor: '15' });
    expect(r.ok && r.datos.valor).toBe(15);
  });
  it('precio fijo mayor que cero, con punto de miles', () => {
    expect(validarPromo({ ...base, tipo: 'precio_fijo', valor: '0' }).ok).toBe(false);
    const r = validarPromo({ ...base, tipo: 'precio_fijo', valor: '4.500' });
    expect(r.ok && r.datos.valor).toBe(4500);
  });
  it('n por valor pide cantidad entera de 2 o más', () => {
    expect(validarPromo({ ...base, tipo: 'n_por_valor', valor: '9.000', cantidad: '1' }).ok).toBe(false);
    expect(validarPromo({ ...base, tipo: 'n_por_valor', valor: '9.000', cantidad: '' }).ok).toBe(false);
    const r = validarPromo({ ...base, tipo: 'n_por_valor', valor: '9.000', cantidad: '3', descripcion: ' leche ' });
    expect(r.ok && r.datos.cantidadRequerida).toBe(3);
    expect(r.ok && r.datos.valor).toBe(9000);
    expect(r.ok && r.datos.descripcion).toBe('leche');
  });
  it('el fin no puede ser antes del inicio', () => {
    const r = validarPromo({ ...base, fin: '30/11/2026' });
    expect(!r.ok && r.errores.fin).toMatch(/antes de empezar/);
    expect(validarPromo({ ...base, fin: '01/12/2026' }).ok).toBe(true);
  });
  it('fechas mal escritas', () => {
    const r = validarPromo({ ...base, inicio: '1/12', fin: '' });
    expect(!r.ok && r.errores.inicio && r.errores.fin).toBeTruthy();
  });
});

describe('promoDe', () => {
  it('busca por producto y tienda', () => {
    const ps = [{ producto_id: 'p1', tienda_id: 't1' }];
    expect(promoDe(ps, 'p1', 't1')).toBe(ps[0]);
    expect(promoDe(ps, 'p1', 't2')).toBeNull();
    expect(promoDe(ps, null, 't1')).toBeNull();
  });
});
