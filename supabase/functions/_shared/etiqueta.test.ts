import { describe, expect, it } from 'vitest';

import {
  calcularConfianza,
  hogarDeFotoPath,
  lecturaVacia,
  normalizarUnidad,
  parsearCantidad,
  parsearPrecio,
  parsearPrecioUnidad,
  parsearRespuestaModelo,
  procesarSalidaModelo,
  razonPrecioUnidad,
  type ConfianzaLectura,
  type LecturaEtiqueta,
} from './etiqueta';

const conf = (v: number): ConfianzaLectura => ({
  nombre: v,
  marca: v,
  cantidad: v,
  unidad: v,
  precio: v,
  precio_unidad_etiqueta: v,
  tienda_detectada: v,
});
const lect = (p: Partial<LecturaEtiqueta>): LecturaEtiqueta => ({ ...lecturaVacia(), ...p });

describe('parsearPrecio', () => {
  it.each([
    ['4.500', 4500],
    ['$4.500', 4500],
    ['$ 4.500,00', 4500],
    ['4500', 4500],
    ['4,500', 4500],
    ['4500.00', 4500],
    ['$12.990', 12990],
    ['1.234.567', 1234567],
    ['$ 4.500 COP', 4500],
    [4500, 4500],
    [4499.6, 4500],
  ])('%s → %s', (entrada, esperado) => {
    expect(parsearPrecio(entrada)).toBe(esperado);
  });
  it.each([
    ['', null],
    ['abc', null],
    [null, null],
    [0, null],
    [-5, null],
    ['$0', null],
  ])('%s → null', (e, r) => {
    expect(parsearPrecio(e)).toBe(r);
  });
});

describe('parsearCantidad', () => {
  it('acepta coma decimal y texto con unidad', () => {
    expect(parsearCantidad('1,5')).toBe(1.5);
    expect(parsearCantidad('500 g')).toBe(500);
    expect(parsearCantidad(250)).toBe(250);
  });
  it('rechaza cero y negativos', () => {
    expect(parsearCantidad(0)).toBeNull();
    expect(parsearCantidad(-2)).toBeNull();
    expect(parsearCantidad(null)).toBeNull();
  });
});

describe('normalizarUnidad', () => {
  it.each([
    ['gr', 'g'],
    ['Gr.', 'g'],
    ['GRAMOS', 'g'],
    ['kilos', 'kg'],
    ['KG', 'kg'],
    ['lt', 'l'],
    ['Litro', 'l'],
    ['ML', 'ml'],
    ['cc', 'ml'],
    ['un', 'und'],
    ['Und.', 'und'],
    ['unidades', 'und'],
  ])('%s → %s', (e, r) => expect(normalizarUnidad(e)).toBe(r));
  it('desconocidas → null', () => {
    expect(normalizarUnidad('docena')).toBeNull();
    expect(normalizarUnidad(null)).toBeNull();
  });
});

describe('parsearPrecioUnidad', () => {
  it('formatos comunes', () => {
    expect(parsearPrecioUnidad('$9 / g')).toEqual({ precio: 9, unidad: 'g' });
    expect(parsearPrecioUnidad('Precio x kg $9.000')).toEqual({ precio: 9000, unidad: 'kg' });
    expect(parsearPrecioUnidad('$ 1.200 por und')).toEqual({ precio: 1200, unidad: 'und' });
  });
  it('ilegible → null', () => {
    expect(parsearPrecioUnidad('oferta especial')).toBeNull();
  });
});

describe('razonPrecioUnidad', () => {
  it('coherente en la misma unidad', () => {
    const r = razonPrecioUnidad(lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: '$9 / g' }));
    expect(r).toBeCloseTo(1);
  });
  it('convierte g y kg', () => {
    const r = razonPrecioUnidad(
      lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: 'Precio x kg $9.000' }),
    );
    expect(r).toBeCloseTo(1);
  });
  it('null si no se puede comparar', () => {
    expect(
      razonPrecioUnidad(lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: '$9 / l' })),
    ).toBeNull();
    expect(razonPrecioUnidad(lect({ precio: 4500 }))).toBeNull();
  });
});

describe('calcularConfianza', () => {
  it('campo null da 0', () => {
    const c = calcularConfianza(lect({ nombre: 'Arroz' }), conf(0.9));
    expect(c.nombre).toBeCloseTo(0.9);
    expect(c.marca).toBe(0);
    expect(c.precio).toBe(0);
  });
  it('precio implausible limita la confianza', () => {
    expect(calcularConfianza(lect({ precio: 5 }), conf(0.95)).precio).toBeLessThanOrEqual(0.2);
    expect(calcularConfianza(lect({ precio: 9_000_000 }), conf(0.95)).precio).toBeLessThanOrEqual(0.2);
    expect(calcularConfianza(lect({ precio: 4500 }), conf(0.95)).precio).toBeCloseTo(0.95);
  });
  it('precio por unidad incoherente (>15%) penaliza', () => {
    const ok = calcularConfianza(
      lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: '$9 / g' }),
      conf(0.9),
    );
    const mal = calcularConfianza(
      lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: '$12 / g' }),
      conf(0.9),
    );
    expect(mal.precio).toBeLessThan(ok.precio);
    expect(mal.precio_unidad_etiqueta).toBeLessThan(ok.precio_unidad_etiqueta);
  });
  it('tolera diferencias pequeñas (<15%)', () => {
    const c = calcularConfianza(
      lect({ precio: 4500, cantidad: 500, unidad: 'g', precio_unidad_etiqueta: '$9,5 / g' }),
      conf(0.9),
    );
    expect(c.precio).toBeGreaterThanOrEqual(0.9);
  });
  it('limita al rango 0-1', () => {
    const c = calcularConfianza(lect({ nombre: 'Arroz' }), conf(7));
    expect(c.nombre).toBe(1);
  });
});

describe('parsearRespuestaModelo y procesarSalidaModelo', () => {
  const json = JSON.stringify({
    es_etiqueta: true,
    nombre: { valor: '  Arroz   blanco ', confianza: 0.9 },
    marca: { valor: 'Diana', confianza: 0.8 },
    cantidad: { valor: 500, confianza: 0.9 },
    unidad: { valor: 'gr', confianza: 0.9 },
    precio: { valor: '$ 4.500,00', confianza: 0.95 },
    precio_unidad_etiqueta: { valor: '$9 / g', confianza: 0.7 },
    tienda_detectada: { valor: '', confianza: 0.5 },
  });
  it('normaliza todo', () => {
    const s = parsearRespuestaModelo('```json\n' + json + '\n```');
    expect(s?.es_etiqueta).toBe(true);
    const { lectura, confianza } = procesarSalidaModelo(s!);
    expect(lectura).toEqual({
      nombre: 'Arroz blanco',
      marca: 'Diana',
      cantidad: 500,
      unidad: 'g',
      precio: 4500,
      precio_unidad_etiqueta: '$9 / g',
      tienda_detectada: null,
    });
    expect(confianza.tienda_detectada).toBe(0);
    expect(confianza.precio).toBeGreaterThan(0.9);
  });
  it('JSON inválido o sin es_etiqueta devuelve null', () => {
    expect(parsearRespuestaModelo('no es json')).toBeNull();
    expect(parsearRespuestaModelo('[]')).toBeNull();
    expect(parsearRespuestaModelo('{"nombre":{"valor":"x"}}')).toBeNull();
  });
});

describe('hogarDeFotoPath', () => {
  it('valida la forma', () => {
    const id = '123e4567-e89b-12d3-a456-426614174000';
    expect(hogarDeFotoPath(`${id}/foto.jpg`)).toBe(id);
    expect(hogarDeFotoPath('x/foto.jpg')).toBeNull();
  });
});
