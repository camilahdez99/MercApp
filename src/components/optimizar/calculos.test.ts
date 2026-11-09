import { describe, expect, it } from 'vitest';

import { chipEscenarios, sinResultados, tipoAhorro } from '@/components/optimizar/calculos';
import type { EscenarioSalida, ResultadoOptimizacion } from '@/hooks/useOptimizador';

function escenario(tipo: EscenarioSalida['tipo'], lineas: number, total: number): EscenarioSalida {
  return {
    tipo,
    completo: true,
    tiendas: lineas
      ? [
          {
            tienda_id: 't1',
            nombre: 'Tienda',
            subtotal: total,
            lineas: Array.from({ length: lineas }, (_, i) => ({
              item_id: `i${i}`,
              producto_id: `p${i}`,
              tienda_id: 't1',
              unidades_a_comprar: 1,
              precio_unitario: 1,
              costo: 1,
              costo_sin_promo: 1,
              promocion_id: null,
            })),
          },
        ]
      : [],
    faltantes: [],
    total,
    ahorro: null,
    items_comparables: 0,
    promos_aplicadas: [],
    aviso_presupuesto: null,
  };
}

function resultado(a: EscenarioSalida, b: EscenarioSalida): ResultadoOptimizacion {
  return { referencia: { modo: 'promedio', tienda_id: null }, una_tienda: a, varias_tiendas: b };
}

describe('chipEscenarios', () => {
  it('gana el de menor total con la misma cobertura', () => {
    const r = resultado(escenario('una_tienda', 3, 100), escenario('varias_tiendas', 3, 90));
    expect(chipEscenarios(r)).toEqual({ tipo: 'varias_tiendas', etiqueta: 'Más barato' });
  });
  it('si la cobertura difiere, el que cubre más es "Más completo", no "Más barato"', () => {
    const r = resultado(escenario('una_tienda', 2, 50), escenario('varias_tiendas', 3, 90));
    expect(chipEscenarios(r)).toEqual({ tipo: 'varias_tiendas', etiqueta: 'Más completo' });
  });
  it('empate exacto: ninguno', () => {
    const r = resultado(escenario('una_tienda', 3, 90), escenario('varias_tiendas', 3, 90));
    expect(chipEscenarios(r)).toBeNull();
  });
  it('sin líneas: ninguno', () => {
    const r = resultado(escenario('una_tienda', 0, 0), escenario('varias_tiendas', 0, 0));
    expect(chipEscenarios(r)).toBeNull();
    expect(sinResultados(r)).toBe(true);
  });
});

describe('tipoAhorro', () => {
  it('clasifica por signo', () => {
    expect(tipoAhorro(null)).toBe('sin_dato');
    expect(tipoAhorro(500)).toBe('ahorro');
    expect(tipoAhorro(-500)).toBe('extra');
    expect(tipoAhorro(0)).toBe('igual');
  });
});
