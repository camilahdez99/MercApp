import { describe, expect, it } from 'vitest';

import { anchoDestino, fechaDeExif, nivelConfianza, rutaFoto } from '@/components/precios/foto';
import { funcionNoDesplegada, mensajeLectura } from '@/lib/etiqueta';

describe('fechaDeExif', () => {
  const ahora = new Date(2026, 10, 19, 18, 0, 0);
  it('lee DateTimeOriginal', () => {
    const f = fechaDeExif({ DateTimeOriginal: '2026:11:18 14:03:22' }, ahora)!;
    expect([f.getFullYear(), f.getMonth(), f.getDate(), f.getHours()]).toEqual([2026, 10, 18, 14]);
  });
  it('usa DateTime si falta el original', () => {
    expect(fechaDeExif({ DateTime: '2026:11:01 09:00:00' }, ahora)?.getDate()).toBe(1);
  });
  it('null si no hay, es basura, futura o muy vieja', () => {
    expect(fechaDeExif(null, ahora)).toBeNull();
    expect(fechaDeExif({}, ahora)).toBeNull();
    expect(fechaDeExif({ DateTimeOriginal: 'hoy' }, ahora)).toBeNull();
    expect(fechaDeExif({ DateTimeOriginal: '2026:12:25 10:00:00' }, ahora)).toBeNull();
    expect(fechaDeExif({ DateTimeOriginal: '1999:01:01 10:00:00' }, ahora)).toBeNull();
    expect(fechaDeExif({ DateTimeOriginal: '2026:13:40 10:00:00' }, ahora)).toBeNull();
  });
});

describe('nivelConfianza', () => {
  it('usa los umbrales del contrato', () => {
    expect(nivelConfianza(0.95)).toBe('alta');
    expect(nivelConfianza(0.8)).toBe('alta');
    expect(nivelConfianza(0.79)).toBe('media');
    expect(nivelConfianza(0.5)).toBe('media');
    expect(nivelConfianza(0.49)).toBe('baja');
    expect(nivelConfianza(undefined)).toBe('baja');
  });
});

describe('foto', () => {
  it('reduce solo si pasa de 1600 px', () => {
    expect(anchoDestino(4000)).toBe(1600);
    expect(anchoDestino(1200)).toBeNull();
    expect(anchoDestino(undefined)).toBeNull();
  });
  it('arma la ruta {hogar}/{uuid}.jpg', () => {
    expect(rutaFoto('h1', 'u1')).toBe('h1/u1.jpg');
    expect(rutaFoto('h1')).toMatch(/^h1\/[0-9a-f-]{36}\.jpg$/);
  });
});

describe('errores de lectura', () => {
  it('detecta función no desplegada', () => {
    expect(funcionNoDesplegada({ status: 404, body: { code: 'NOT_FOUND' } })).toBe(true);
    expect(funcionNoDesplegada({ status: 404 })).toBe(true);
    expect(funcionNoDesplegada({ nombre: 'FunctionsFetchError' })).toBe(true);
    expect(funcionNoDesplegada({ status: 404, body: { code: 'foto_no_encontrada' } })).toBe(false);
    expect(funcionNoDesplegada({ status: 422, body: { code: 'no_es_etiqueta' } })).toBe(false);
  });
  it('traduce el code', () => {
    expect(mensajeLectura('no_es_etiqueta')).toContain('no parece una etiqueta');
    expect(mensajeLectura(null)).toContain('completa los datos');
  });
});
