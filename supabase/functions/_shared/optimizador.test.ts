import { describe, expect, it } from 'vitest';
import {
  aBase,
  aPesos,
  costoConPromo,
  elegirTiendaReferencia,
  mejorCostoConPromos,
  mejoresOpcionesDeItem,
  optimizarLista,
  unidadBase,
  unidadesAComprar,
  type EntradaOptimizador,
  type ItemLista,
  type Promocion,
  type PrecioProducto,
  type Tienda,
  type Unidad,
} from './optimizador';

// ─────────────────────────── Datos de apoyo ───────────────────────────────

const t = (id: string, extra: Partial<Tienda> = {}): Tienda => ({
  id,
  nombre: `Tienda ${id}`,
  activa: true,
  ...extra,
});

const pr = (
  producto_id: string,
  grupo_id: string,
  tienda_id: string,
  valor: number,
  cantidad: number,
  unidad: Unidad,
): PrecioProducto => ({ producto_id, grupo_id, tienda_id, valor, cantidad, unidad });

const promo = (
  id: string,
  tipo: Promocion['tipo'],
  producto_id: string,
  tienda_id: string,
  valor: number | null,
  cantidad_requerida: number | null = null,
): Promocion => ({ id, tipo, producto_id, tienda_id, valor, cantidad_requerida });

// Dataset principal.
// Ítems: i1 = arroz 2 kg, i2 = leche 3 l, i3 = huevos 45 und.
const ITEMS: ItemLista[] = [
  { id: 'i1', grupo_id: 'arroz', cantidad: 2, unidad: 'kg' },
  { id: 'i2', grupo_id: 'leche', cantidad: 3, unidad: 'l' },
  { id: 'i3', grupo_id: 'huevo', cantidad: 45, unidad: 'und' },
];
const PRECIOS: PrecioProducto[] = [
  // Arroz 500 g: t1 3000, t2 3200. Arroz 1 kg: t1 5500, t2 5000, t3 5200.
  pr('a500', 'arroz', 't1', 3000, 500, 'g'),
  pr('a500', 'arroz', 't2', 3200, 500, 'g'),
  pr('a1k', 'arroz', 't1', 5500, 1, 'kg'),
  pr('a1k', 'arroz', 't2', 5000, 1, 'kg'),
  pr('a1k', 'arroz', 't3', 5200, 1, 'kg'),
  // Leche 1 l: t1 4000, t2 4200, t3 3900.
  pr('l1', 'leche', 't1', 4000, 1, 'l'),
  pr('l1', 'leche', 't2', 4200, 1, 'l'),
  pr('l1', 'leche', 't3', 3900, 1, 'l'),
  // Huevos x30: t1 15000, t2 14000 (t3 no tiene).
  pr('h30', 'huevo', 't1', 15000, 30, 'und'),
  pr('h30', 'huevo', 't2', 14000, 30, 'und'),
];
const TIENDAS: Tienda[] = [t('t1'), t('t2'), t('t3')];

// Huevos solo en t1: si t1 está inactiva, nadie vende i3.
const SIN_HUEVOS_T2 = PRECIOS.filter((x) => !(x.producto_id === 'h30' && x.tienda_id === 't2'));

function entrada(extra: Partial<EntradaOptimizador> = {}): EntradaOptimizador {
  return { items: ITEMS, tiendas: TIENDAS, precios: PRECIOS, promociones: [], ...extra };
}

/*
 * Cálculo a mano del dataset principal:
 *  i1 (2 kg): empaque 500 g -> 4 u; empaque 1 kg -> 2 u.
 *     t1: min(4*3000=12000, 2*5500=11000) = 11000 (a1k) · t2: min(12800, 10000) = 10000 (a1k) · t3: 2*5200 = 10400
 *  i2 (3 l): 3 u. t1 12000 · t2 12600 · t3 11700
 *  i3 (45 und): ceil(45/30) = 2 u. t1 30000 · t2 28000
 *  Totales una tienda: t1 = 11000+12000+30000 = 53000 · t2 = 10000+12600+28000 = 50600 · t3 cubre solo i1,i2 (22100)
 *  Escenario A: t2 con 50600. Escenario B sin límite: i1->t2 10000, i2->t3 11700, i3->t2 28000 = 49700.
 */

// ─────────────────────────── Unidades ─────────────────────────────────────

describe('unidades a base', () => {
  it('g y kg van a kg; ml y l a l; und queda igual', () => {
    expect(aBase(500, 'g')).toEqual({ cantidad: 0.5, unidad: 'kg' });
    expect(aBase(2, 'kg')).toEqual({ cantidad: 2, unidad: 'kg' });
    expect(aBase(250, 'ml')).toEqual({ cantidad: 0.25, unidad: 'l' });
    expect(aBase(1.5, 'l')).toEqual({ cantidad: 1.5, unidad: 'l' });
    expect(aBase(30, 'und')).toEqual({ cantidad: 30, unidad: 'und' });
  });

  it('no arrastra ruido de punto flotante', () => {
    expect(aBase(300, 'g').cantidad).toBe(0.3);
    expect(aBase(700, 'ml').cantidad).toBe(0.7);
  });

  it('coincide con unidad_base de v_precio_actual', () => {
    expect(unidadBase('g')).toBe('kg');
    expect(unidadBase('kg')).toBe('kg');
    expect(unidadBase('ml')).toBe('l');
    expect(unidadBase('l')).toBe('l');
    expect(unidadBase('und')).toBe('und');
  });
});

describe('unidadesAComprar', () => {
  it('redondea hacia arriba entre unidades distintas', () => {
    expect(unidadesAComprar({ cantidad: 2, unidad: 'kg' }, { cantidad: 500, unidad: 'g' })).toBe(4);
    // 1200 g / 500 g = 2,4 -> 3
    expect(unidadesAComprar({ cantidad: 1.2, unidad: 'kg' }, { cantidad: 500, unidad: 'g' })).toBe(3);
    expect(unidadesAComprar({ cantidad: 1, unidad: 'l' }, { cantidad: 250, unidad: 'ml' })).toBe(4);
    expect(unidadesAComprar({ cantidad: 1500, unidad: 'ml' }, { cantidad: 1, unidad: 'l' })).toBe(2);
  });

  it('cuando es exacto no sube de más (sin falsos redondeos por flotante)', () => {
    // 0,3 kg = 300 g; empaque de 100 g -> exactamente 3
    expect(unidadesAComprar({ cantidad: 0.3, unidad: 'kg' }, { cantidad: 100, unidad: 'g' })).toBe(3);
    expect(unidadesAComprar({ cantidad: 0.7, unidad: 'l' }, { cantidad: 100, unidad: 'ml' })).toBe(7);
  });

  it('mínimo 1 empaque aunque se necesite menos', () => {
    expect(unidadesAComprar({ cantidad: 1, unidad: 'g' }, { cantidad: 1, unidad: 'kg' })).toBe(1);
  });

  it('sin unidad: cantidad de empaques (hacia arriba)', () => {
    expect(unidadesAComprar({ cantidad: 3, unidad: null }, { cantidad: 500, unidad: 'g' })).toBe(3);
    expect(unidadesAComprar({ cantidad: 2.2, unidad: null }, { cantidad: 1, unidad: 'l' })).toBe(3);
  });

  it('unidades incompatibles o datos inválidos dan null', () => {
    expect(unidadesAComprar({ cantidad: 1, unidad: 'kg' }, { cantidad: 1, unidad: 'l' })).toBeNull();
    expect(unidadesAComprar({ cantidad: 3, unidad: 'und' }, { cantidad: 500, unidad: 'g' })).toBeNull();
    expect(unidadesAComprar({ cantidad: 0, unidad: 'kg' }, { cantidad: 1, unidad: 'kg' })).toBeNull();
  });
});

// ─────────────────────────── Promociones ──────────────────────────────────

describe('costoConPromo', () => {
  it('sin promoción: u * p', () => {
    expect(costoConPromo(3, 1000, null)).toBe(3000);
  });

  it('descuento_pct: u * p * (1 - v/100)', () => {
    // 3 * 1000 * 0,8 = 2400
    expect(costoConPromo(3, 1000, promo('x', 'descuento_pct', 'p', 't', 20))).toBe(2400);
    // 3 * 1000 * 0,67 = 2010 (sin 2009,9999...)
    expect(costoConPromo(3, 1000, promo('x', 'descuento_pct', 'p', 't', 33))).toBe(2010);
  });

  it('precio_fijo: u * v', () => {
    expect(costoConPromo(3, 1000, promo('x', 'precio_fijo', 'p', 't', 800))).toBe(2400);
  });

  it('n_por_valor: floor(u/N) * V + (u mod N) * p, con resto y sin completar N', () => {
    const p = promo('x', 'n_por_valor', 'p', 't', 2000, 3); // 3 por $2.000
    expect(costoConPromo(7, 900, p)).toBe(2 * 2000 + 1 * 900); // 4900
    expect(costoConPromo(6, 900, p)).toBe(4000); // sin resto
    expect(costoConPromo(2, 900, p)).toBe(1800); // menos de N: precio normal
    expect(costoConPromo(3, 900, p)).toBe(2000);
  });

  it('2x1: ceil(u/2) * p, con cantidad impar', () => {
    const p = promo('x', '2x1', 'p', 't', null);
    expect(costoConPromo(1, 1000, p)).toBe(1000);
    expect(costoConPromo(3, 1000, p)).toBe(2000); // ceil(1,5) = 2
    expect(costoConPromo(4, 1000, p)).toBe(2000);
    expect(costoConPromo(5, 1000, p)).toBe(3000);
  });

  it('promoción con datos incompletos se ignora', () => {
    expect(costoConPromo(3, 1000, promo('x', 'precio_fijo', 'p', 't', null))).toBe(3000);
    expect(costoConPromo(3, 1000, promo('x', 'n_por_valor', 'p', 't', 2000, null))).toBe(3000);
  });
});

describe('mejorCostoConPromos', () => {
  it('elige la promo de menor costo', () => {
    const r = mejorCostoConPromos(3, 1000, [
      promo('a', 'descuento_pct', 'p', 't', 10), // 2700
      promo('b', '2x1', 'p', 't', null), // 2000
    ]);
    expect(r.costo).toBe(2000);
    expect(r.promocion?.id).toBe('b');
    expect(r.costo_sin_promo).toBe(3000);
  });

  it('no aplica una promo que sale más cara que el precio normal', () => {
    // 3 sueltos = 8000 (p=2666,67 no, usamos p=2000, u=4 = 8000); "3 por $7.000" -> 7000 + 2000 = 9000
    const r = mejorCostoConPromos(4, 2000, [promo('a', 'n_por_valor', 'p', 't', 7000, 3)]);
    expect(r.promocion).toBeNull();
    expect(r.costo).toBe(8000);
  });

  it('empate entre promos: menor id', () => {
    const r = mejorCostoConPromos(2, 1000, [
      promo('z', 'descuento_pct', 'p', 't', 50),
      promo('b', 'precio_fijo', 'p', 't', 500),
    ]);
    expect(r.costo).toBe(1000);
    expect(r.promocion?.id).toBe('b');
  });
});

// ─────────────────────────── Mejor opción ─────────────────────────────────

describe('mejor opción por (ítem, tienda)', () => {
  const activas = new Set(['t1', 't2', 't3']);

  it('toma el candidato de menor costo en cada tienda', () => {
    const m = mejoresOpcionesDeItem(ITEMS[0], activas, PRECIOS, []);
    expect(m.get('t1')).toMatchObject({ producto_id: 'a1k', unidades: 2, costo: 11000 });
    expect(m.get('t2')).toMatchObject({ producto_id: 'a1k', unidades: 2, costo: 10000 });
    expect(m.get('t3')).toMatchObject({ producto_id: 'a1k', unidades: 2, costo: 10400 });
  });

  it('con producto preferido solo considera ese producto', () => {
    const m = mejoresOpcionesDeItem(
      { ...ITEMS[0], producto_preferido_id: 'a500' },
      activas,
      PRECIOS,
      [],
    );
    expect(m.get('t1')).toMatchObject({ producto_id: 'a500', unidades: 4, costo: 12000 });
    expect(m.get('t2')).toMatchObject({ producto_id: 'a500', costo: 12800 });
    expect(m.has('t3')).toBe(false); // t3 no vende ese producto
  });

  it('una promo puede cambiar qué presentación gana', () => {
    // a500 en t1: 4 u con 2x1 -> ceil(4/2)=2 * 3000 = 6000 < 11000 de a1k
    const m = mejoresOpcionesDeItem(ITEMS[0], activas, PRECIOS, [
      promo('pr1', '2x1', 'a500', 't1', null),
    ]);
    expect(m.get('t1')).toMatchObject({ producto_id: 'a500', costo: 6000 });
    expect(m.get('t1')?.promocion?.id).toBe('pr1');
  });

  it('empate de costo: menor producto_id', () => {
    const precios = [pr('p-b', 'g', 't1', 100, 1, 'und'), pr('p-a', 'g', 't1', 100, 1, 'und')];
    const m = mejoresOpcionesDeItem(
      { id: 'x', grupo_id: 'g', cantidad: 1, unidad: null },
      new Set(['t1']),
      precios,
      [],
    );
    expect(m.get('t1')?.producto_id).toBe('p-a');
  });

  it('ignora tiendas inactivas, otros grupos y unidades incompatibles', () => {
    const precios = [
      ...PRECIOS,
      pr('otro', 'arroz', 't1', 1, 1, 'l'), // unidad incompatible con kg
      pr('ajeno', 'sal', 't1', 1, 1, 'kg'), // otro grupo
    ];
    const m = mejoresOpcionesDeItem(ITEMS[0], new Set(['t2']), precios, []);
    expect([...m.keys()]).toEqual(['t2']);
    expect(m.get('t2')?.producto_id).toBe('a1k');
  });
});

// ─────────────────────────── Escenario A ──────────────────────────────────

describe('escenario A (una tienda)', () => {
  it('gana la tienda de menor total entre las que cubren todo', () => {
    const r = optimizarLista(entrada());
    const a = r.una_tienda;
    expect(a.completo).toBe(true);
    expect(a.faltantes).toEqual([]);
    expect(a.tiendas).toHaveLength(1);
    expect(a.tiendas[0].tienda_id).toBe('t2');
    expect(a.tiendas[0].subtotal).toBe(50600);
    expect(a.total).toBe(50600);
    expect(a.tiendas[0].lineas.map((l) => [l.item_id, l.unidades_a_comprar, l.costo])).toEqual([
      ['i1', 2, 10000],
      ['i2', 3, 12600],
      ['i3', 2, 28000],
    ]);
  });

  it('si ninguna tienda cubre todo: la que más cubre y los faltantes', () => {
    // Huevos solo en t1 y t1 inactiva -> nadie vende i3. t2 cubre i1,i2 = 22600; t3 cubre i1,i2 = 22100.
    const r = optimizarLista(entrada({ tiendas: [t('t1', { activa: false }), t('t2'), t('t3')], precios: SIN_HUEVOS_T2 }));
    const a = r.una_tienda;
    expect(a.completo).toBe(false);
    expect(a.faltantes).toEqual(['i3']);
    expect(a.tiendas.map((g) => g.tienda_id)).toEqual(['t3']); // misma cobertura, menor total
    expect(a.total).toBe(22100);
  });

  it('mayor cobertura gana aunque su total sea mayor', () => {
    // Solo t1 y t3 activas; t1 cubre 3 ítems (53000), t3 cubre 2 (22100).
    const r = optimizarLista(entrada({ tiendas: [t('t1'), t('t2', { activa: false }), t('t3')] }));
    expect(r.una_tienda.tiendas[0].tienda_id).toBe('t1');
    expect(r.una_tienda.completo).toBe(true);
    expect(r.una_tienda.total).toBe(53000);
  });
});

// ─────────────────────────── Escenario B ──────────────────────────────────

describe('escenario B (varias tiendas)', () => {
  it('sin límite: cada ítem a su tienda más barata', () => {
    const b = optimizarLista(entrada()).varias_tiendas;
    expect(b.completo).toBe(true);
    expect(b.total).toBe(49700);
    expect(b.tiendas.map((g) => [g.tienda_id, g.subtotal])).toEqual([
      ['t2', 38000],
      ['t3', 11700],
    ]);
  });

  it('limite_tiendas = 1 equivale a la mejor tienda única', () => {
    const b = optimizarLista(entrada({ limite_tiendas: 1 })).varias_tiendas;
    expect(b.tiendas.map((g) => g.tienda_id)).toEqual(['t2']);
    expect(b.total).toBe(50600);
    expect(b.completo).toBe(true);
  });

  it('limite_tiendas = 2 prueba combinaciones y gana la de menor total', () => {
    // {t1,t2}: 10000+12000+28000 = 50000 · {t1,t3}: 10400+11700+30000 = 52100 · {t2,t3}: 49700
    const b = optimizarLista(entrada({ limite_tiendas: 2 })).varias_tiendas;
    expect(b.total).toBe(49700);
    expect(b.tiendas.map((g) => g.tienda_id)).toEqual(['t2', 't3']);
  });

  it('límite mayor o igual al número de tiendas no restringe', () => {
    expect(optimizarLista(entrada({ limite_tiendas: 3 })).varias_tiendas.total).toBe(49700);
    expect(optimizarLista(entrada({ limite_tiendas: 10 })).varias_tiendas.total).toBe(49700);
  });

  it('el límite fuerza a repartir en menos tiendas (3 ítems, cada uno más barato en una tienda distinta)', () => {
    const items: ItemLista[] = ['x', 'y', 'z'].map((g) => ({
      id: `i-${g}`,
      grupo_id: g,
      cantidad: 1,
      unidad: null,
    }));
    const precios = [
      pr('px', 'x', 't1', 100, 1, 'und'), pr('px', 'x', 't2', 150, 1, 'und'), pr('px', 'x', 't3', 150, 1, 'und'),
      pr('py', 'y', 't1', 150, 1, 'und'), pr('py', 'y', 't2', 100, 1, 'und'), pr('py', 'y', 't3', 150, 1, 'und'),
      pr('pz', 'z', 't1', 150, 1, 'und'), pr('pz', 'z', 't2', 150, 1, 'und'), pr('pz', 'z', 't3', 100, 1, 'und'),
    ];
    const base = { items, tiendas: TIENDAS, precios, promociones: [] };
    const libre = optimizarLista(base);
    expect(libre.varias_tiendas.total).toBe(300);
    expect(libre.varias_tiendas.tiendas).toHaveLength(3);

    // Con 2 tiendas todas las combinaciones suman 350 (empate): gana {t1,t2} (orden por id);
    // x -> t1 (100), y -> t2 (100), z empata 150/150 -> t1 (menor id).
    const lim2 = optimizarLista({ ...base, limite_tiendas: 2 }).varias_tiendas;
    expect(lim2.total).toBe(350);
    expect(lim2.tiendas.map((g) => [g.tienda_id, g.lineas.map((l) => l.item_id)])).toEqual([
      ['t1', ['i-x', 'i-z']],
      ['t2', ['i-y']],
    ]);

    // Escenario A: las tres tiendas suman 400 -> empate -> menor id (t1).
    expect(libre.una_tienda.total).toBe(400);
    expect(libre.una_tienda.tiendas[0].tienda_id).toBe('t1');
  });

  it('con tienda sin precio para un ítem: queda faltante en B si nadie lo vende', () => {
    const r = optimizarLista(entrada({ tiendas: [t('t1', { activa: false }), t('t2'), t('t3')], precios: SIN_HUEVOS_T2 }));
    const b = r.varias_tiendas;
    expect(b.completo).toBe(false);
    expect(b.faltantes).toEqual(['i3']);
    // i1 -> t2 (10000), i2 -> t3 (11700)
    expect(b.total).toBe(21700);
  });

  it('con límite y cobertura distinta, prefiere cubrir más ítems', () => {
    // t1 inactiva no existe. Solo {t2,t3}; límite 1: t2 cubre i1,i2,i3 (50600), t3 cubre 2 -> t2.
    const r = optimizarLista(
      entrada({ tiendas: [t('t1', { activa: false }), t('t2'), t('t3')], limite_tiendas: 1 }),
    );
    // i3 sin dueño (huevos solo en t2 y t1: t2 sí vende huevos)
    expect(r.varias_tiendas.tiendas.map((g) => g.tienda_id)).toEqual(['t2']);
    expect(r.varias_tiendas.completo).toBe(true);
    expect(r.varias_tiendas.total).toBe(50600);
  });
});

// ─────────────────────────── Salida ───────────────────────────────────────

describe('salida: ahorro, promos y presupuesto', () => {
  it('ahorro frente a la tienda de referencia con todos los ítems comparables', () => {
    // Referencia t1 = 11000 + 12000 + 30000 = 53000.
    // A (t2 = 50600): 1000 - 600 + 2000 = 2400. B (49700): 1000 + 300 + 2000 = 3300.
    const r = optimizarLista(entrada({ tienda_referencia_id: 't1' }));
    expect(r.referencia).toEqual({ modo: 'tienda', tienda_id: 't1' });
    expect(r.una_tienda.ahorro).toBe(2400);
    expect(r.una_tienda.items_comparables).toBe(3);
    expect(r.varias_tiendas.ahorro).toBe(3300);
  });

  it('el ahorro solo cuenta ítems con precio en ambos lados', () => {
    // Referencia t3 solo tiene i1 (10400) e i2 (11700); i3 no se compara.
    // A (t2): i1 10400-10000 = 400; i2 11700-12600 = -900 -> -500.
    // B: i1 400; i2 11700-11700 = 0 -> 400.
    const r = optimizarLista(entrada({ tienda_referencia_id: 't3' }));
    expect(r.una_tienda.items_comparables).toBe(2);
    expect(r.una_tienda.ahorro).toBe(-500);
    expect(r.varias_tiendas.items_comparables).toBe(2);
    expect(r.varias_tiendas.ahorro).toBe(400);
  });

  it('sin tienda de referencia usa el promedio por ítem entre tiendas con precio', () => {
    // i1: (11000+10000+10400)/3 = 10466,67 -> 10467 · i2: (12000+12600+11700)/3 = 12100 · i3: (30000+28000)/2 = 29000
    // A (t2): (10467-10000) + (12100-12600) + (29000-28000) = 467 - 500 + 1000 = 967
    const r = optimizarLista(entrada());
    expect(r.referencia).toEqual({ modo: 'promedio', tienda_id: null });
    expect(r.una_tienda.ahorro).toBe(967);
  });

  it('referencia sin ningún precio comparable: ahorro null', () => {
    const r = optimizarLista(entrada({ tienda_referencia_id: 'no-existe' }));
    expect(r.una_tienda.ahorro).toBeNull();
    expect(r.una_tienda.items_comparables).toBe(0);
  });

  it('promos aplicadas: se reflejan en línea, ahorro de la promo y total', () => {
    // Leche en t3 con 2x1: 3 u -> ceil(1,5)=2 * 3900 = 7800 (sin promo 11700, ahorra 3900).
    const r = optimizarLista(entrada({ promociones: [promo('pm1', '2x1', 'l1', 't3', null)] }));
    const b = r.varias_tiendas;
    expect(b.total).toBe(10000 + 7800 + 28000);
    expect(b.promos_aplicadas).toEqual([
      { promocion_id: 'pm1', tipo: '2x1', item_id: 'i2', producto_id: 'l1', tienda_id: 't3', ahorro: 3900 },
    ]);
    const linea = b.tiendas.find((g) => g.tienda_id === 't3')?.lineas[0];
    expect(linea).toMatchObject({ costo: 7800, costo_sin_promo: 11700, promocion_id: 'pm1' });
    expect(r.una_tienda.promos_aplicadas).toEqual([]); // A es en t2, que no tiene promo
  });

  it('promo que sale más cara no se aplica', () => {
    // 3 por $13.000 en t3 (3 sueltos = 11700): se ignora.
    const r = optimizarLista(
      entrada({ promociones: [promo('pm2', 'n_por_valor', 'l1', 't3', 13000, 3)] }),
    );
    expect(r.varias_tiendas.promos_aplicadas).toEqual([]);
    expect(r.varias_tiendas.total).toBe(49700);
  });

  it('aviso de presupuesto', () => {
    const r = optimizarLista(entrada({ presupuesto_restante: 50000 }));
    expect(r.una_tienda.aviso_presupuesto).toEqual({ excede: true, exceso: 600 }); // 50600 - 50000
    expect(r.varias_tiendas.aviso_presupuesto).toEqual({ excede: false, exceso: 0 });
    expect(optimizarLista(entrada()).una_tienda.aviso_presupuesto).toBeNull();
  });

  it('redondea solo en la salida, a pesos', () => {
    // 3 u * 333,33 = 999,99 -> 1000
    const r = optimizarLista({
      items: [{ id: 'i', grupo_id: 'g', cantidad: 3, unidad: null }],
      tiendas: [t('t1')],
      precios: [pr('p', 'g', 't1', 333.33, 1, 'und')],
      promociones: [],
    });
    expect(r.una_tienda.total).toBe(1000);
    expect(r.una_tienda.tiendas[0].lineas[0].precio_unitario).toBe(333.33);
    expect(aPesos(0.1 + 0.2 + 1000.4)).toBe(1001); // 1000,7 -> 1001
    expect(aPesos(2.5)).toBe(3);
  });

  it('el subtotal y el total son suma de líneas ya redondeadas', () => {
    // Dos líneas de 100,4: cada una 100; el total suma las líneas redondeadas
    const r = optimizarLista({
      items: [
        { id: 'i1', grupo_id: 'g', cantidad: 1, unidad: null },
        { id: 'i2', grupo_id: 'h', cantidad: 1, unidad: null },
      ],
      tiendas: [t('t1')],
      precios: [pr('p', 'g', 't1', 100.4, 1, 'und'), pr('q', 'h', 't1', 100.4, 1, 'und')],
      promociones: [],
    });
    expect(r.una_tienda.tiendas[0].lineas.map((l) => l.costo)).toEqual([100, 100]);
    expect(r.una_tienda.total).toBe(200); // no 201 (suma de 200,8 redondeada)
  });
});

// ─────────────────────────── Casos borde ──────────────────────────────────

describe('casos borde', () => {
  it('lista vacía', () => {
    const r = optimizarLista(entrada({ items: [] }));
    for (const e of [r.una_tienda, r.varias_tiendas]) {
      expect(e.completo).toBe(true);
      expect(e.tiendas).toEqual([]);
      expect(e.faltantes).toEqual([]);
      expect(e.total).toBe(0);
      expect(e.ahorro).toBeNull();
    }
  });

  it('sin tiendas activas: todo faltante', () => {
    const r = optimizarLista(entrada({ tiendas: [t('t1', { activa: false })] }));
    expect(r.una_tienda.completo).toBe(false);
    expect(r.una_tienda.faltantes).toEqual(['i1', 'i2', 'i3']);
    expect(r.varias_tiendas.faltantes).toEqual(['i1', 'i2', 'i3']);
    expect(r.una_tienda.total).toBe(0);
  });

  it('ítem cuyo producto preferido no tiene precio queda faltante', () => {
    const r = optimizarLista(
      entrada({ items: [{ ...ITEMS[0], producto_preferido_id: 'no-tiene-precio' }] }),
    );
    expect(r.una_tienda.faltantes).toEqual(['i1']);
  });

  it('es determinista: mismo resultado sin importar el orden de entrada', () => {
    const a = optimizarLista(entrada());
    const b = optimizarLista(
      entrada({ precios: [...PRECIOS].reverse(), tiendas: [...TIENDAS].reverse() }),
    );
    expect(b).toEqual(a);
  });
});

// ─────────────────────────── Tienda de referencia ─────────────────────────

describe('elegirTiendaReferencia', () => {
  it('la de más compras en 90 días', () => {
    expect(elegirTiendaReferencia(TIENDAS, { t1: 2, t2: 5 }, ITEMS, PRECIOS)).toBe('t2');
  });

  it('ignora tiendas inactivas aunque tengan más compras', () => {
    const tiendas = [t('t1'), t('t2', { activa: false }), t('t3')];
    expect(elegirTiendaReferencia(tiendas, { t1: 2, t2: 9 }, ITEMS, PRECIOS)).toBe('t1');
  });

  it('sin compras: la favorita activa con precios de la lista', () => {
    const tiendas = [t('t1'), t('t2', { favorita: true }), t('t3', { favorita: true })];
    // t2 cubre 3 ítems, t3 cubre 2
    expect(elegirTiendaReferencia(tiendas, {}, ITEMS, PRECIOS)).toBe('t2');
  });

  it('sin compras ni favorita: null (se usa el promedio)', () => {
    expect(elegirTiendaReferencia(TIENDAS, {}, ITEMS, PRECIOS)).toBeNull();
  });
});
