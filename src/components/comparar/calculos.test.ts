import { describe, expect, it } from 'vitest';

import { buscarSustitucionLista } from '@/components/comparar/calculos';
import type { Oferta } from '@/hooks/useComparador';

function oferta(producto: string, valor: number, cantidad: number, unidad: string, activa = true): Oferta {
  const base = unidad === 'g' ? 'kg' : unidad;
  const enBase = unidad === 'g' ? cantidad / 1000 : cantidad;
  return {
    cantidad,
    fecha: null,
    grupo_id: 'g1',
    hogar_id: 'h1',
    origen: 'manual',
    precio_unidad_base: valor / enBase,
    producto_id: producto,
    tienda_id: `t-${producto}`,
    unidad,
    unidad_base: base,
    valor,
    tiendas: { nombre: 'Tienda', activa },
    productos: { nombre: producto, marca: null },
  };
}

describe('buscarSustitucionLista', () => {
  const pequeno = oferta('p500', 5000, 500, 'g'); // $10.000/kg
  const grande = oferta('p5kg', 30000, 5, 'kg'); // $6.000/kg

  it('no sugiere si el costo real de la cantidad pedida no baja (500 g vs 5 kg, pido 500 g)', () => {
    const r = buscarSustitucionLista([pequeno, grande], 'p500', { cantidad: 500, unidad: 'g' });
    expect(r).toBeNull();
  });

  it('sugiere cuando pedir más hace que la presentación grande salga más barata', () => {
    // 5 kg: 10 paquetes de 500 g = $50.000 contra un paquete de 5 kg = $30.000.
    const r = buscarSustitucionLista([pequeno, grande], 'p500', { cantidad: 5, unidad: 'kg' });
    expect(r).toMatchObject({ tipo: 'ahorro', ahorro: 20000, unidades: 1, costo: 30000 });
  });

  it('preferido sin oferta en tiendas activas: ofrece la más barata, sin ahorro', () => {
    const r = buscarSustitucionLista([pequeno, grande, oferta('inactivo', 1000, 500, 'g', false)], 'inactivo', {
      cantidad: 500,
      unidad: 'g',
    });
    expect(r).toMatchObject({ tipo: 'no_disponible', costo: 5000 });
    expect(r).not.toHaveProperty('ahorro');
    expect(r?.oferta.producto_id).toBe('p500');
  });

  it('sin ofertas en el grupo: nada que ofrecer', () => {
    expect(buscarSustitucionLista([], 'p500', { cantidad: 1, unidad: null })).toBeNull();
  });
});
