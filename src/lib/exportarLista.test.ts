import { describe, expect, it } from 'vitest';

import { escaparHtml, formatearFecha, htmlDeLista, textoCantidadItem, textoDeLista, type DatosLista } from './exportarLista';

const base: DatosLista = {
  hogar: 'Casa de Cami',
  fecha: new Date(2026, 10, 19),
  secciones: [
    {
      titulo: 'Éxito',
      subtotal: 12500,
      items: [{ nombre: 'Arroz blanco', cantidad: '2 kg', comprar: 'Diana · Arroz · 500 g', precio: 12500 }],
    },
  ],
  total: 12500,
};

describe('exportarLista', () => {
  it('escapa HTML del texto del usuario', () => {
    expect(escaparHtml(`<b>"a" & 'b'</b>`)).toBe('&lt;b&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/b&gt;');
    const html = htmlDeLista({
      ...base,
      hogar: '<script>alert(1)</script>',
      secciones: [{ titulo: null, items: [{ nombre: '<img src=x onerror=1>', cantidad: '1 empaque' }] }],
    });
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=1&gt;');
  });

  it('muestra título con hogar y fecha en español, total y pie', () => {
    const html = htmlDeLista(base);
    expect(html).toContain('Casa de Cami');
    expect(html).toContain('19 de noviembre de 2026');
    expect(html).toContain('$12.500');
    expect(html).toContain('Total estimado de tu compra');
    expect(html).toContain('Hecha con MercApp');
    expect(html).toContain('class="caja"');
  });

  it('sin escenario no muestra precios ni total', () => {
    const html = htmlDeLista({
      ...base,
      total: null,
      secciones: [{ titulo: null, items: [{ nombre: 'Café', cantidad: '1 empaque' }] }],
    });
    expect(html).not.toContain('class="precio"');
    expect(html).not.toContain('Total estimado');
    expect(html).not.toContain('class="seccion"');
  });

  it('maneja hogar vacío y lista vacía', () => {
    const html = htmlDeLista({ hogar: '  ', fecha: base.fecha, secciones: [] });
    expect(html).toContain('Mi hogar');
    expect(html).toContain('Tu lista está vacía.');
  });

  it('texto plano incluye casillas, subtotal y total', () => {
    const t = textoDeLista(base);
    expect(t).toContain('Éxito ($12.500)');
    expect(t).toContain('[ ] Arroz blanco - 2 kg (Diana · Arroz · 500 g) - $12.500');
    expect(t).toContain('Total estimado: $12.500');
    expect(t.endsWith('Hecha con MercApp')).toBe(true);
  });

  it('formatea cantidades y fechas', () => {
    expect(textoCantidadItem(1.5, 'kg')).toBe('1,5 kg');
    expect(textoCantidadItem(1, null)).toBe('1 empaque');
    expect(textoCantidadItem(3, null)).toBe('3 empaques');
    expect(formatearFecha(new Date(2026, 0, 5))).toBe('5 de enero de 2026');
  });
});
