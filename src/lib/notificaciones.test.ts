import { describe, expect, it } from 'vitest';

import {
  TIPOS_ALERTA,
  combinarConfig,
  etiquetaCampana,
  fechaRelativa,
  metaDeTipo,
  textoContador,
  validarUmbral,
} from './notificaciones';

const ahora = new Date(2026, 10, 19, 15, 0, 0);
const hace = (ms: number) => new Date(ahora.getTime() - ms);

describe('fechaRelativa', () => {
  it('cubre minutos, horas, ayer, días y fecha', () => {
    expect(fechaRelativa(hace(10_000), ahora)).toBe('ahora mismo');
    expect(fechaRelativa(hace(5 * 60_000), ahora)).toBe('hace 5 min');
    expect(fechaRelativa(hace(3 * 3_600_000), ahora)).toBe('hace 3 h');
    expect(fechaRelativa(new Date(2026, 10, 18, 22, 0), ahora)).toBe('ayer');
    expect(fechaRelativa(new Date(2026, 10, 16, 9, 0), ahora)).toBe('hace 3 días');
    expect(fechaRelativa(new Date(2026, 10, 3, 9, 0), ahora)).toBe('3 nov');
    expect(fechaRelativa(new Date(2025, 11, 25, 9, 0), ahora)).toBe('25 dic 2025');
  });
  it('acepta texto ISO y tolera basura', () => {
    expect(fechaRelativa(hace(2 * 60_000).toISOString(), ahora)).toBe('hace 2 min');
    expect(fechaRelativa('no es fecha', ahora)).toBe('');
  });
});

describe('metaDeTipo', () => {
  it('tiene metadatos para todos los tipos y uno genérico', () => {
    for (const t of TIPOS_ALERTA) expect(metaDeTipo(t).titulo.length).toBeGreaterThan(0);
    expect(metaDeTipo('otro').titulo).toBe('Alerta');
    expect(metaDeTipo('bajada').conUmbral).toBe(true);
    expect(metaDeTipo('promo_nueva').conUmbral).toBe(false);
  });
});

describe('contador', () => {
  it('texto y etiqueta', () => {
    expect(textoContador(0)).toBe('');
    expect(textoContador(4)).toBe('4');
    expect(textoContador(9)).toBe('9');
    expect(textoContador(10)).toBe('9+');
    expect(etiquetaCampana(3)).toBe('Alertas, 3 sin leer');
    expect(etiquetaCampana(0)).toBe('Alertas, sin leer: ninguna');
  });
});

describe('validarUmbral', () => {
  it('acepta enteros 1-90', () => {
    expect(validarUmbral('10')).toEqual({ ok: true, valor: 10 });
    expect(validarUmbral(' 25 % ')).toEqual({ ok: true, valor: 25 });
    expect(validarUmbral(90)).toEqual({ ok: true, valor: 90 });
  });
  it('rechaza vacío, cero, decimales, negativos y muy altos', () => {
    for (const x of ['', '0', '7.5', '7,5', '-3', '91', 'abc']) expect(validarUmbral(x).ok).toBe(false);
  });
});

describe('combinarConfig', () => {
  it('sin filas: todo activo con 10 %', () => {
    const c = combinarConfig(null);
    expect(c).toHaveLength(TIPOS_ALERTA.length);
    expect(c.every((x) => x.activa && x.umbral === 10)).toBe(true);
  });
  it('respeta lo guardado y rellena lo demás', () => {
    const c = combinarConfig([
      { tipo: 'bajada', activa: false, umbral_pct: 20 },
      { tipo: 'subida_fuerte', activa: true, umbral_pct: null },
      { tipo: 'desconocido', activa: false, umbral_pct: 5 },
    ]);
    expect(c.find((x) => x.tipo === 'bajada')).toEqual({ tipo: 'bajada', activa: false, umbral: 20 });
    expect(c.find((x) => x.tipo === 'subida_fuerte')?.umbral).toBe(10);
    expect(c.find((x) => x.tipo === 'promo_nueva')?.activa).toBe(true);
  });
});
