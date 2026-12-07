import { leerCantidad } from '@/components/productos/unidades';
import { describe, expect, it } from 'vitest';

import { DIGITOS_CODIGO } from '@/lib/codigo';
import {
  ajustarCantidadEmpaque,
  filtrarCantidad,
  LIMITES,
  normalizarCodigoInvitacion,
  parsearNumero,
  validarCantidadLista,
  validarCantidadProducto,
  validarCodigoBarras,
  validarCodigoInvitacion,
  validarCodigoOtp,
  validarContrasenaLogin,
  validarContrasenaNueva,
  validarCorreo,
  validarPrecio,
  validarPresupuesto,
  validarPromocion,
  validarTexto,
  validarUmbral,
  validarUnidades,
} from '@/lib/validacion';

const nombre = { campo: 'el nombre', max: 60, obligatorio: true } as const;

describe('LIMITES (deben coincidir con las restricciones de la base de datos)', () => {
  it('tienen los valores acordados', () => {
    expect(LIMITES).toMatchObject({
      nombrePersona: 60,
      nombreHogar: 60,
      nombreTienda: 80,
      direccion: 200,
      nombreProducto: 120,
      marca: 60,
      nombreGrupo: 80,
      nombreLista: 80,
      descripcionPromo: 200,
      correo: 254,
      contrasenaMin: 8,
      contrasenaMax: 20,
      contrasenaBytesMax: 72,
      codigoBarrasMin: 8,
      codigoBarrasMax: 14,
      precioMax: 100_000_000,
      cantidadCaracteres: 3,
      cantidadProductoMax: 999,
      cantidadListaMax: 999,
      unidadesMax: 999,
      presupuestoMax: 1_000_000_000,
      umbralPctMax: 100,
    });
  });
});

describe('validarTexto: vacíos y espacios', () => {
  it('vacío obligatorio se rechaza', () => {
    expect(validarTexto('', nombre)).toMatch(/Escribe el nombre/);
  });
  it('solo espacios obligatorio se rechaza', () => {
    expect(validarTexto('     ', nombre)).not.toBeNull();
  });
  it('solo tabulaciones y saltos se tratan como vacío', () => {
    expect(validarTexto(' \t \n ', nombre)).not.toBeNull();
  });
  it('vacío opcional es válido', () => {
    expect(validarTexto('', { campo: 'la marca', max: 60 })).toBeNull();
    expect(validarTexto('   ', { campo: 'la marca', max: 60 })).toBeNull();
    expect(validarTexto(null, { campo: 'la marca', max: 60 })).toBeNull();
    expect(validarTexto(undefined, { campo: 'la marca', max: 60 })).toBeNull();
  });
  it('null o undefined obligatorio se rechaza', () => {
    expect(validarTexto(null, nombre)).not.toBeNull();
    expect(validarTexto(undefined, nombre)).not.toBeNull();
  });
});

describe('validarTexto: límites de largo', () => {
  it('exactamente en el límite es válido', () => {
    expect(validarTexto('a'.repeat(60), nombre)).toBeNull();
  });
  it('límite + 1 se rechaza', () => {
    expect(validarTexto('a'.repeat(61), nombre)).toMatch(/máximo 60/);
  });
  it('10.000 caracteres se rechaza', () => {
    expect(validarTexto('a'.repeat(10_000), nombre)).not.toBeNull();
  });
  it('los espacios de los bordes no cuentan (trim)', () => {
    expect(validarTexto(`  ${'a'.repeat(60)}  `, nombre)).toBeNull();
  });
  it('los espacios internos sí cuentan', () => {
    expect(validarTexto('a '.repeat(31), nombre)).not.toBeNull();
  });
  it.each([
    ['nombrePersona', LIMITES.nombrePersona],
    ['nombreHogar', LIMITES.nombreHogar],
    ['nombreTienda', LIMITES.nombreTienda],
    ['direccion', LIMITES.direccion],
    ['nombreProducto', LIMITES.nombreProducto],
    ['marca', LIMITES.marca],
    ['nombreGrupo', LIMITES.nombreGrupo],
    ['nombreLista', LIMITES.nombreLista],
    ['descripcionPromo', LIMITES.descripcionPromo],
  ])('cada campo respeta su límite: %s (%i)', (_n, max) => {
    expect(validarTexto('x'.repeat(max), { campo: 'el campo', max })).toBeNull();
    expect(validarTexto('x'.repeat(max + 1), { campo: 'el campo', max })).not.toBeNull();
  });
});

describe('validarTexto: emojis, tildes y signos', () => {
  it('un emoji cuenta como 1 carácter', () => {
    expect(validarTexto('🍎', { campo: 'el nombre', max: 1, obligatorio: true })).toBeNull();
  });
  it('60 emojis caben en un límite de 60', () => {
    expect(validarTexto('🍎'.repeat(60), nombre)).toBeNull();
  });
  it('61 emojis no caben en un límite de 60', () => {
    expect(validarTexto('🍎'.repeat(61), nombre)).not.toBeNull();
  });
  it('emoji compuesto por code points se cuenta por code point', () => {
    expect([...'👍🏽'].length).toBe(2);
    expect(validarTexto('👍🏽', { campo: 'el nombre', max: 2 })).toBeNull();
    expect(validarTexto('👍🏽', { campo: 'el nombre', max: 1 })).not.toBeNull();
  });
  it('acepta tildes y ñ', () => {
    expect(validarTexto('Piña colada ÁÉÍÓÚ üñ', nombre)).toBeNull();
    expect(validarTexto('Año Nuevo, Café Águila', nombre)).toBeNull();
  });
  it('acepta comillas y signos', () => {
    expect(validarTexto(`Leche "entera" 1/2 L - O'Brien & Co. (1°) #5 ¡Oferta! ¿Sí? 50% $`, { ...nombre, max: 120 })).toBeNull();
  });
});

describe('validarTexto: intentos de inyección (se aceptan como texto normal)', () => {
  // La protección real es que Supabase usa consultas parametrizadas: el texto nunca se
  // concatena en SQL. Estas pruebas documentan que NO hace falta (ni conviene) prohibir
  // comillas o palabras como DROP: son texto legítimo y se guardan tal cual.
  it('"\'; DROP TABLE productos; --" se acepta como texto', () => {
    expect(validarTexto("'; DROP TABLE productos; --", nombre)).toBeNull();
  });
  it('"\' OR \'1\'=\'1" se acepta como texto', () => {
    expect(validarTexto("' OR '1'='1", nombre)).toBeNull();
  });
  it('"<script>alert(1)</script>" se acepta como texto (React Native lo escapa al mostrarlo)', () => {
    expect(validarTexto('<script>alert(1)</script>', nombre)).toBeNull();
  });
  it('HTML con atributos se acepta como texto', () => {
    expect(validarTexto('<img src=x onerror=alert(1)>', nombre)).toBeNull();
  });
  it('sigue aplicando el límite de largo a un intento de inyección', () => {
    expect(validarTexto("' OR '1'='1".padEnd(61, 'x'), nombre)).not.toBeNull();
  });
});

describe('validarTexto: caracteres de control', () => {
  it('rechaza \\u0000 (nulo)', () => {
    expect(validarTexto('Arroz\u0000Diana', nombre)).toMatch(/caracteres que no podemos guardar/);
  });
  it('rechaza otros caracteres de control', () => {
    expect(validarTexto('a\u0001b', nombre)).not.toBeNull();
    expect(validarTexto('a\u001Fb', nombre)).not.toBeNull();
    expect(validarTexto('a\u007Fb', nombre)).not.toBeNull();
  });
  it('rechaza saltos de línea y tabulaciones dentro del texto', () => {
    expect(validarTexto('línea1\nlínea2', nombre)).not.toBeNull();
    expect(validarTexto('col1\tcol2', nombre)).not.toBeNull();
    expect(validarTexto('a\rb', nombre)).not.toBeNull();
  });
  it('rechaza un control aunque el campo sea opcional', () => {
    expect(validarTexto('a\u0000', { campo: 'la marca', max: 60 })).not.toBeNull();
  });
});

describe('validarCorreo', () => {
  it.each(['ana@ejemplo.com', 'ana.perez+mercado@correo.co', '  ana@ejemplo.com  ', 'a@b.io', 'ñandu@dominio.com.co'])(
    'acepta %j',
    (c) => expect(validarCorreo(c)).toBeNull()
  );
  it.each([
    '',
    '   ',
    'ana',
    'ana@',
    '@ejemplo.com',
    'ana@ejemplo',
    'ana@@ejemplo.com',
    'ana perez@ejemplo.com',
    'ana@ejemplo .com',
    'ana@.com',
    'ana@ejemplo..com',
    'ana@ejemplo.',
    'ana@ejem\nplo.com',
    'a@b@c.com',
  ])('rechaza %j', (c) => expect(validarCorreo(c)).not.toBeNull());
  it('rechaza null y undefined', () => {
    expect(validarCorreo(null)).not.toBeNull();
    expect(validarCorreo(undefined)).not.toBeNull();
  });
  it('254 caracteres exactos es válido; 255 no', () => {
    const local = 'a'.repeat(254 - '@b.co'.length);
    expect(validarCorreo(`${local}@b.co`)).toBeNull();
    expect(validarCorreo(`a${local}@b.co`)).toMatch(/máximo 254/);
  });
  it('un intento de inyección como correo se rechaza por formato', () => {
    expect(validarCorreo("' OR '1'='1")).not.toBeNull();
  });
});

describe('validarContrasenaNueva', () => {
  it('7 caracteres se rechaza', () => {
    expect(validarContrasenaNueva('abcde12')).toMatch(/al menos 8/);
  });
  it('8 caracteres con letra y número es válida', () => {
    expect(validarContrasenaNueva('abcdef12')).toBeNull();
  });
  it('8 sin número se rechaza', () => {
    expect(validarContrasenaNueva('abcdefgh')).toMatch(/letras y números/);
  });
  it('solo números se rechaza', () => {
    expect(validarContrasenaNueva('12345678')).toMatch(/letras y números/);
  });
  it('solo símbolos se rechaza', () => {
    expect(validarContrasenaNueva('!!!!!!!!')).not.toBeNull();
  });
  it('vacía se rechaza', () => {
    expect(validarContrasenaNueva('')).not.toBeNull();
    expect(validarContrasenaNueva(null)).not.toBeNull();
  });
  it('20 caracteres exactos es válida', () => {
    expect(validarContrasenaNueva('a1'.repeat(10))).toBeNull();
  });
  it('21 caracteres se rechaza', () => {
    expect(validarContrasenaNueva(`${'a1'.repeat(10)}x`)).toMatch(/máximo 20/);
  });
  it('72 caracteres se rechaza', () => {
    expect(validarContrasenaNueva('a1'.repeat(36))).toMatch(/máximo 20/);
  });
  it('20 caracteres con tildes es válida (caben en 72 bytes)', () => {
    expect(validarContrasenaNueva(`1${'é'.repeat(19)}`)).toBeNull();
  });
  it('20 emojis superan los 72 bytes de Supabase y se rechaza', () => {
    const clave = `a1${'🍎'.repeat(18)}`;
    expect([...clave].length).toBe(20);
    expect(validarContrasenaNueva(clave)).toMatch(/emojis/);
  });
  it('con tildes y ñ es válida', () => {
    expect(validarContrasenaNueva('Contraseña1ñ')).toBeNull();
  });
  it('los espacios al inicio cuentan para el largo mínimo', () => {
    expect(validarContrasenaNueva('  abcde1')).toBeNull(); // 8 con los dos espacios
    expect(validarContrasenaNueva('  abcd1')).not.toBeNull(); // 7
  });
  it('acepta espacios, símbolos y emojis mientras tenga letra y número', () => {
    expect(validarContrasenaNueva('mi clave 2026!')).toBeNull();
    expect(validarContrasenaNueva('clave123🍎')).toBeNull();
  });
  it('acepta letras con tilde como letra', () => {
    expect(validarContrasenaNueva('ñññññññ1')).toBeNull();
  });
});

describe('validarContrasenaLogin (no exige reglas nuevas)', () => {
  it('vacía se rechaza', () => {
    expect(validarContrasenaLogin('')).not.toBeNull();
    expect(validarContrasenaLogin(null)).not.toBeNull();
  });
  it('una contraseña vieja corta o sin número se acepta', () => {
    expect(validarContrasenaLogin('123456')).toBeNull();
    expect(validarContrasenaLogin('abc')).toBeNull();
  });
  it('72 bytes es válida; 73 se rechaza', () => {
    expect(validarContrasenaLogin('a'.repeat(72))).toBeNull();
    expect(validarContrasenaLogin('a'.repeat(73))).not.toBeNull();
  });
  it('72 caracteres con tildes que superan 72 bytes se rechaza', () => {
    expect(validarContrasenaLogin('é'.repeat(72))).not.toBeNull();
  });
  it('no hace trim: una contraseña de solo espacios no es vacía', () => {
    expect(validarContrasenaLogin('   ')).toBeNull();
  });
});

describe('parsearNumero (formato colombiano)', () => {
  it.each([
    ['4500', 4500],
    ['4.500', 4500],
    ['4.500,50', 4500.5],
    [' 4500 ', 4500],
    ['12,5', 12.5],
    ['0', 0],
    ['0,5', 0.5],
    ['1.234.567', 1234567],
    ['100.000.000', 100_000_000],
    ['007', 7],
  ])('%j -> %s', (texto, esperado) => {
    expect(parsearNumero(texto)).toBe(esperado);
  });
  it.each([
    '',
    '   ',
    'abc',
    '12abc',
    '1e9',
    '1E9',
    '-5',
    '+5',
    'Infinity',
    '-Infinity',
    'NaN',
    '4.50',
    '4.5',
    '1.2345',
    '4,500,00',
    '4,555',
    '1..000',
    '0x10',
    '$4.500',
    '4 500',
  ])('rechaza %j', (texto) => {
    expect(parsearNumero(texto)).toBeNull();
  });
  it('rechaza null, undefined y no-cadenas', () => {
    expect(parsearNumero(null)).toBeNull();
    expect(parsearNumero(undefined)).toBeNull();
    expect(parsearNumero(5 as unknown as string)).toBeNull();
  });
  it('un número gigantesco sigue siendo finito o se rechaza, nunca NaN', () => {
    const r = parsearNumero('9'.repeat(400));
    expect(r === null || Number.isFinite(r)).toBe(true);
  });
});

describe('validarPrecio', () => {
  it.each(['1', '4.500', '4.500,50', '100.000.000', ' 8500 '])('acepta %j', (t) => {
    expect(validarPrecio(t)).toBeNull();
  });
  it('rechaza vacío y solo espacios', () => {
    expect(validarPrecio('')).not.toBeNull();
    expect(validarPrecio('   ')).not.toBeNull();
    expect(validarPrecio(null)).not.toBeNull();
  });
  it('rechaza 0', () => {
    expect(validarPrecio('0')).toMatch(/mayor que cero/);
  });
  it.each(['-5', 'abc', '1e9', 'Infinity', 'NaN'])('rechaza %j', (t) => {
    expect(validarPrecio(t)).not.toBeNull();
  });
  it('100.000.001 supera el máximo', () => {
    expect(validarPrecio('100.000.001')).toMatch(/demasiado alto/);
  });
  it('100.000.000 exactos es válido', () => {
    expect(validarPrecio('100.000.000')).toBeNull();
  });
  it('acepta un número ya leído por el formulario', () => {
    expect(validarPrecio(8500)).toBeNull();
    expect(validarPrecio(0)).not.toBeNull();
    expect(validarPrecio(-1)).not.toBeNull();
    expect(validarPrecio(Infinity)).not.toBeNull();
    expect(validarPrecio(NaN)).not.toBeNull();
    expect(validarPrecio(100_000_001)).not.toBeNull();
  });
});

describe('validarCantidadProducto', () => {
  it('acepta 1, 500, 1,5 y el máximo', () => {
    expect(validarCantidadProducto('1')).toBeNull();
    expect(validarCantidadProducto('500')).toBeNull();
    expect(validarCantidadProducto('1,5')).toBeNull();
    expect(validarCantidadProducto('999')).toBeNull();
  });
  it('rechaza 1.000, 0, vacío y letras', () => {
    expect(validarCantidadProducto('1.000')).toMatch(/demasiado alta/);
    expect(validarCantidadProducto('0')).not.toBeNull();
    expect(validarCantidadProducto('')).not.toBeNull();
    expect(validarCantidadProducto('mucho')).not.toBeNull();
  });
});

describe('validarCantidadLista', () => {
  it('acepta hasta 999', () => {
    expect(validarCantidadLista('999')).toBeNull();
    expect(validarCantidadLista('2')).toBeNull();
    expect(validarCantidadLista(1.5)).toBeNull();
  });
  it('rechaza 1000, 0 y negativos', () => {
    expect(validarCantidadLista('1000')).not.toBeNull();
    expect(validarCantidadLista('0')).not.toBeNull();
    expect(validarCantidadLista('-1')).not.toBeNull();
  });
});

describe('validarUnidades (entero 1 a 999)', () => {
  it('acepta 1, 2 y 999', () => {
    expect(validarUnidades('1')).toBeNull();
    expect(validarUnidades('2')).toBeNull();
    expect(validarUnidades('999')).toBeNull();
  });
  it('rechaza 0, 1000, decimales, vacío y letras', () => {
    expect(validarUnidades('0')).not.toBeNull();
    expect(validarUnidades('1000')).not.toBeNull();
    expect(validarUnidades('1.000')).not.toBeNull();
    expect(validarUnidades('2,5')).toMatch(/entero/);
    expect(validarUnidades('')).not.toBeNull();
    expect(validarUnidades('dos')).not.toBeNull();
    expect(validarUnidades('1e2')).not.toBeNull();
  });
});

describe('validarPresupuesto', () => {
  it('acepta 450.000 y el máximo (1.000.000.000)', () => {
    expect(validarPresupuesto('450.000')).toBeNull();
    expect(validarPresupuesto('1.000.000.000')).toBeNull();
    expect(validarPresupuesto(450000)).toBeNull();
  });
  it('rechaza 1.000.000.001, 0, vacío y negativos', () => {
    expect(validarPresupuesto('1.000.000.001')).toMatch(/demasiado alto/);
    expect(validarPresupuesto('0')).not.toBeNull();
    expect(validarPresupuesto('')).not.toBeNull();
    expect(validarPresupuesto('-450.000')).not.toBeNull();
  });
});

describe('validarUmbral (porcentaje de alertas)', () => {
  it('acepta 1, 15 y 100', () => {
    expect(validarUmbral('1')).toBeNull();
    expect(validarUmbral('15')).toBeNull();
    expect(validarUmbral('100')).toBeNull();
  });
  it('rechaza 0, 101, vacío, letras y decimales con coma', () => {
    expect(validarUmbral('0')).not.toBeNull();
    expect(validarUmbral('101')).toMatch(/no puede pasar de 100/);
    expect(validarUmbral('')).not.toBeNull();
    expect(validarUmbral('abc')).not.toBeNull();
    expect(validarUmbral('-1')).not.toBeNull();
  });
});

describe('validarCodigoBarras (opcional)', () => {
  it('vacío o espacios es válido', () => {
    expect(validarCodigoBarras('')).toBeNull();
    expect(validarCodigoBarras('   ')).toBeNull();
    expect(validarCodigoBarras(null)).toBeNull();
  });
  it('8, 13 y 14 dígitos son válidos', () => {
    expect(validarCodigoBarras('12345678')).toBeNull();
    expect(validarCodigoBarras('7701234567890')).toBeNull();
    expect(validarCodigoBarras('12345678901234')).toBeNull();
  });
  it('7 y 15 dígitos se rechazan', () => {
    expect(validarCodigoBarras('1234567')).toMatch(/entre 8 y 14/);
    expect(validarCodigoBarras('123456789012345')).toMatch(/entre 8 y 14/);
  });
  it('con letras, guiones o espacios internos se rechaza', () => {
    expect(validarCodigoBarras('1234abcd5678')).toMatch(/solo lleva números/);
    expect(validarCodigoBarras('1234-5678')).not.toBeNull();
    expect(validarCodigoBarras('1234 5678')).not.toBeNull();
    expect(validarCodigoBarras("1' OR '1'='1")).not.toBeNull();
  });
});

describe('validarCodigoInvitacion', () => {
  it('acepta 6 letras o números', () => {
    expect(validarCodigoInvitacion('A1B2C3')).toBeNull();
    expect(validarCodigoInvitacion('ABCDEF')).toBeNull();
    expect(validarCodigoInvitacion('123456')).toBeNull();
  });
  it('normaliza a mayúsculas y recorta', () => {
    expect(validarCodigoInvitacion(' a1b2c3 ')).toBeNull();
    expect(normalizarCodigoInvitacion(' a1b2c3 ')).toBe('A1B2C3');
  });
  it('rechaza vacío, 5 y 7 caracteres', () => {
    expect(validarCodigoInvitacion('')).not.toBeNull();
    expect(validarCodigoInvitacion('A1B2C')).not.toBeNull();
    expect(validarCodigoInvitacion('A1B2C3D')).not.toBeNull();
  });
  it('rechaza símbolos y espacios internos', () => {
    expect(validarCodigoInvitacion('A1B-C3')).not.toBeNull();
    expect(validarCodigoInvitacion('A1 B2C')).not.toBeNull();
    expect(validarCodigoInvitacion("' OR 1")).not.toBeNull();
  });
});

describe('validarCodigoOtp', () => {
  it(`acepta exactamente ${DIGITOS_CODIGO} dígitos`, () => {
    expect(validarCodigoOtp('0'.repeat(DIGITOS_CODIGO))).toBeNull();
    expect(validarCodigoOtp(` ${'7'.repeat(DIGITOS_CODIGO)} `)).toBeNull();
  });
  it('rechaza vacío, menos, más, letras y símbolos', () => {
    expect(validarCodigoOtp('')).not.toBeNull();
    expect(validarCodigoOtp('1'.repeat(DIGITOS_CODIGO - 1))).not.toBeNull();
    expect(validarCodigoOtp('1'.repeat(DIGITOS_CODIGO + 1))).not.toBeNull();
    expect(validarCodigoOtp('1234abcd')).not.toBeNull();
    expect(validarCodigoOtp('1234 678')).not.toBeNull();
    expect(validarCodigoOtp(null)).not.toBeNull();
  });
});

describe('validarPromocion', () => {
  const fechas = { inicio: '2026-12-01', fin: '2026-12-31' };

  it('2x1 sin valor es válida', () => {
    expect(validarPromocion({ tipo: '2x1', valor: null, cantidad_requerida: null, ...fechas })).toBeNull();
  });
  it('2x1 con valor se rechaza', () => {
    expect(validarPromocion({ tipo: '2x1', valor: 10, cantidad_requerida: null, ...fechas })).not.toBeNull();
  });

  describe('descuento_pct: 0 < valor < 100', () => {
    const d = (valor: number | null) =>
      validarPromocion({ tipo: 'descuento_pct', valor, cantidad_requerida: null, ...fechas });
    it('acepta 15, 0,5 y 99,99', () => {
      expect(d(15)).toBeNull();
      expect(d(0.5)).toBeNull();
      expect(d(99.99)).toBeNull();
    });
    it('rechaza 0, 100, 101, negativos, null y no finitos', () => {
      expect(d(0)).not.toBeNull();
      expect(d(100)).not.toBeNull();
      expect(d(101)).not.toBeNull();
      expect(d(-5)).not.toBeNull();
      expect(d(null)).not.toBeNull();
      expect(d(NaN)).not.toBeNull();
      expect(d(Infinity)).not.toBeNull();
    });
  });

  describe('precio_fijo: 0 < valor <= precioMax', () => {
    const p = (valor: number | null) =>
      validarPromocion({ tipo: 'precio_fijo', valor, cantidad_requerida: null, ...fechas });
    it('acepta 4.500 y el máximo', () => {
      expect(p(4500)).toBeNull();
      expect(p(LIMITES.precioMax)).toBeNull();
    });
    it('rechaza 0, negativos, null y más que el máximo', () => {
      expect(p(0)).not.toBeNull();
      expect(p(-1)).not.toBeNull();
      expect(p(null)).not.toBeNull();
      expect(p(LIMITES.precioMax + 1)).toMatch(/demasiado alto/);
    });
  });

  describe('n_por_valor: cantidad_requerida 2..999 y valor > 0', () => {
    const n = (valor: number | null, cantidad: number | null) =>
      validarPromocion({ tipo: 'n_por_valor', valor, cantidad_requerida: cantidad, ...fechas });
    it('acepta 3 por 9.000 y los extremos 2 y 999', () => {
      expect(n(9000, 3)).toBeNull();
      expect(n(9000, 2)).toBeNull();
      expect(n(9000, 999)).toBeNull();
    });
    it('rechaza cantidad 1, 0, 1000, decimal o null', () => {
      expect(n(9000, 1)).not.toBeNull();
      expect(n(9000, 0)).not.toBeNull();
      expect(n(9000, 1000)).toMatch(/999/);
      expect(n(9000, 2.5)).not.toBeNull();
      expect(n(9000, null)).not.toBeNull();
    });
    it('rechaza valor 0, null o mayor que el máximo', () => {
      expect(n(0, 3)).not.toBeNull();
      expect(n(null, 3)).not.toBeNull();
      expect(n(LIMITES.precioMax + 1, 3)).not.toBeNull();
    });
  });

  it('un tipo desconocido se rechaza', () => {
    expect(validarPromocion({ tipo: 'regalo', valor: null, cantidad_requerida: null, ...fechas })).not.toBeNull();
    expect(validarPromocion({ tipo: '', valor: null, cantidad_requerida: null, ...fechas })).not.toBeNull();
  });

  describe('fechas: fin >= inicio', () => {
    const f = (inicio: string, fin: string) =>
      validarPromocion({ tipo: '2x1', valor: null, cantidad_requerida: null, inicio, fin });
    it('fin igual a inicio es válida', () => {
      expect(f('2026-12-01', '2026-12-01')).toBeNull();
    });
    it('fin posterior a inicio es válida', () => {
      expect(f('2026-12-01', '2027-01-15')).toBeNull();
    });
    it('fin anterior a inicio se rechaza', () => {
      expect(f('2026-12-02', '2026-12-01')).toMatch(/no puede terminar antes/);
    });
    it('fechas vacías se rechazan', () => {
      expect(f('', '2026-12-01')).not.toBeNull();
      expect(f('2026-12-01', '')).not.toBeNull();
    });
  });
});

describe('Cantidades negativas o en cero (ej. leche, cantidad -2)', () => {
  it.each(['-2', ' -2', '-0,5', '-1.000', '0', '0,0', '00'])('producto: rechaza %j', (t) => {
    expect(validarCantidadProducto(t)).not.toBeNull();
  });
  it.each([-2, 0, -0.5, Number.NaN, Number.NEGATIVE_INFINITY])('producto: rechaza el número %s', (n) => {
    expect(validarCantidadProducto(n)).not.toBeNull();
  });
  it.each(['-2', '0', '0,0'])('lista: rechaza %j', (t) => {
    expect(validarCantidadLista(t)).not.toBeNull();
  });
  it.each(['-1', '0', '-999'])('unidades: rechaza %j', (t) => {
    expect(validarUnidades(t)).not.toBeNull();
  });
  it('un negativo explica que debe ser mayor que cero', () => {
    expect(validarCantidadProducto('-2')).toMatch(/mayor que cero/);
    expect(validarCantidadLista('-2')).toMatch(/mayor que cero/);
    expect(validarUnidades('-1')).toMatch(/mayor que cero/);
  });
  it('el lector de cantidades del formulario devuelve null con negativos y cero', () => {
    for (const t of ['-2', '0', '0,0', '-0,5', '- 2']) expect(leerCantidad(t)).toBeNull();
    expect(leerCantidad('2')).toBe(2);
  });
});

describe('Campos de cantidad: sin letras y máximo 3 caracteres', () => {
  it.each([
    ['2', '2'],
    ['abc', ''],
    ['2 kilos', '2'],
    ['-2', '2'],
    ['1e9', '19'],
    ['99999999', '999'],
    ['1,5', '1,5'],
    ['1.5', '1,5'],
    ['1,,5', '1,5'],
    ['1,2,3', '1,2'],
    ['<script>', ''],
    ["'; DROP", ''],
    ['🍎3', '3'],
  ])('%j queda %j', (entrada, esperado) => {
    expect(filtrarCantidad(entrada)).toBe(esperado);
  });
  it('unidades enteras: sin coma', () => {
    expect(filtrarCantidad('2,5', { decimales: false })).toBe('25');
    expect(filtrarCantidad('1000', { decimales: false })).toBe('100');
    expect(filtrarCantidad('dos', { decimales: false })).toBe('');
  });
  it('nunca pasa de 3 caracteres, así que nunca supera 999', () => {
    for (const t of ['123456', '9'.repeat(50), '12,345']) {
      expect(filtrarCantidad(t).length).toBeLessThanOrEqual(3);
    }
  });
});

describe('Cantidad leída por la IA que no cabe en 3 caracteres', () => {
  it('1000 g pasa a 1 kg y 1500 ml a 1,5 l', () => {
    expect(ajustarCantidadEmpaque(1000, 'g')).toEqual({ cantidad: 1, unidad: 'kg' });
    expect(ajustarCantidadEmpaque(1500, 'ml')).toEqual({ cantidad: 1.5, unidad: 'l' });
  });
  it('lo que ya cabe no cambia', () => {
    expect(ajustarCantidadEmpaque(500, 'g')).toEqual({ cantidad: 500, unidad: 'g' });
    expect(ajustarCantidadEmpaque(12, 'und')).toEqual({ cantidad: 12, unidad: 'und' });
  });
});
