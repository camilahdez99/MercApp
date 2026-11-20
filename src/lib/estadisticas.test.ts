import { describe, expect, it } from 'vitest';

import {
  estadoPresupuesto,
  etiquetaMes,
  mesActualBogota,
  parsearPresupuesto,
  precioCorto,
  presupuestoATexto,
  rellenarMeses,
  textoAhorro,
  textoPresupuesto,
  textoRestante,
  ultimosMeses,
} from '@/lib/estadisticas';

describe('mes en Colombia', () => {
  it('usa UTC-5', () => {
    expect(mesActualBogota(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11-01');
    expect(mesActualBogota(new Date('2026-12-01T05:00:00Z'))).toBe('2026-12-01');
  });
  it('ultimosMeses cruza el año', () => {
    expect(ultimosMeses(6, '2026-02-01')).toEqual([
      '2025-09-01', '2025-10-01', '2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01',
    ]);
  });
  it('etiqueta en español', () => {
    expect(etiquetaMes('2026-11-01')).toBe('nov');
    expect(etiquetaMes('2026-12-01')).toBe('dic');
    expect(etiquetaMes('2026-01-01')).toBe('ene');
  });
});

describe('rellenarMeses', () => {
  it('pone 0 en los meses sin datos y convierte textos numéricos', () => {
    const r = rellenarMeses(
      [{ mes: '2026-11-01', gasto_total: '120000', ahorro_total: -500, num_compras: 2 }],
      ['2026-10-01', '2026-11-01']
    );
    expect(r).toEqual([
      { mes: '2026-10-01', gasto: 0, ahorro: 0, compras: 0 },
      { mes: '2026-11-01', gasto: 120000, ahorro: -500, compras: 2 },
    ]);
  });
});

describe('barra de presupuesto', () => {
  it('cambia de color en 80 % y 100 %', () => {
    expect(estadoPresupuesto(360000, 450000).nivel).toBe('ok'); // 80 % justo
    expect(estadoPresupuesto(360001, 450000).nivel).toBe('atencion');
    expect(estadoPresupuesto(450000, 450000).nivel).toBe('atencion');
    expect(estadoPresupuesto(450001, 450000).nivel).toBe('excedido');
  });
  it('limita el relleno a 100', () => {
    const e = estadoPresupuesto(900000, 450000);
    expect(e.porcentaje).toBe(200);
    expect(e.relleno).toBe(100);
    expect(e.restante).toBe(-450000);
  });
  it('textos', () => {
    expect(textoPresupuesto(320000, 450000)).toBe('Llevas $320.000 de $450.000 este mes');
    expect(textoPresupuesto(475000, 450000)).toBe('Te pasaste por $25.000');
    expect(textoRestante(320000, 450000)).toBe('Te quedan $130.000');
    expect(textoRestante(450000, 450000)).toBe('Usaste justo todo tu presupuesto');
  });
});

describe('ahorro honesto', () => {
  it('cubre sin compras, cero, negativo y positivo', () => {
    expect(textoAhorro(0, 0)).toMatch(/termines una compra/);
    expect(textoAhorro(0, 2)).toMatch(/no hubo diferencia/);
    expect(textoAhorro(-3000, 1)).toBe('Este mes pagaste $3.000 más que en tu tienda de siempre.');
    expect(textoAhorro(12500, 1)).toBe('Pagaste $12.500 menos que en tu tienda de siempre.');
  });
});

describe('precioCorto', () => {
  it('abrevia', () => {
    expect(precioCorto(850)).toBe('$850');
    expect(precioCorto(320000)).toBe('$320 mil');
    expect(precioCorto(1250000)).toBe('$1,3 M');
    expect(precioCorto(2000000)).toBe('$2 M');
  });
});

describe('parsearPresupuesto', () => {
  it('acepta formatos comunes', () => {
    expect(parsearPresupuesto('450.000')).toEqual({ ok: true, valor: 450000 });
    expect(parsearPresupuesto('$ 450,000')).toEqual({ ok: true, valor: 450000 });
    expect(parsearPresupuesto('450000')).toEqual({ ok: true, valor: 450000 });
    expect(parsearPresupuesto('1.250.000')).toEqual({ ok: true, valor: 1250000 });
  });
  it('rechaza lo inválido', () => {
    expect(parsearPresupuesto('').ok).toBe(false);
    expect(parsearPresupuesto('0').ok).toBe(false);
    expect(parsearPresupuesto('abc').ok).toBe(false);
    expect(parsearPresupuesto('-5').ok).toBe(false);
    expect(parsearPresupuesto('12.5').ok).toBe(false);
    expect(parsearPresupuesto('99999999999').ok).toBe(false);
  });
  it('presupuestoATexto', () => {
    expect(presupuestoATexto(450000)).toBe('450.000');
    expect(presupuestoATexto(null)).toBe('');
  });
});
