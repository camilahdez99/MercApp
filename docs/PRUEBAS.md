# Plan y resultados de pruebas — MercApp

Este documento reúne cómo se prueba que la app **no se rompe con datos malos o malintencionados**, en tres capas. La regla de diseño es que **cada capa se protege sola**: aunque alguien se salte la app y llame la API de Supabase directo, la base de datos rechaza lo que no cumple.

| Capa | Qué protege | Dónde | Cómo correrlo |
|---|---|---|---|
| 1. Formularios (cliente) | Mensajes claros antes de enviar; topes de caracteres en cada campo | `src/lib/validacion.ts` y todos los formularios | `npm test` |
| 2. Base de datos (CHECK) | Rechaza textos vacíos, largos o con caracteres de control y números fuera de rango | `supabase/migrations/20261202000000_limites_de_datos.sql` | `scripts/97_pruebas_robustez.sql` en el SQL Editor |
| 3. Seguridad entre hogares (RLS) | Un usuario no ve ni modifica datos de otro hogar | Políticas RLS (`06_rls_y_permisos.sql`) | `scripts/98_pruebas_rls.sql` en el SQL Editor |

## 1. Límites de datos

Los mismos límites están en la app (`LIMITES` en `src/lib/validacion.ts`) y en la base (restricciones CHECK).

| Dato | Regla |
|---|---|
| Contraseña nueva | 8 a 20 caracteres, con al menos una letra y un número. Además no puede pasar de 72 bytes, el máximo que acepta Supabase Auth (bcrypt): con muchos emojis 20 caracteres pueden superarlo. |
| Contraseña al iniciar sesión | No vacía y máximo 72 bytes. No se exige el tope de 20 ni las reglas nuevas para no bloquear cuentas creadas antes. |
| Correo | Formato nombre@dominio.tld, máximo 254 caracteres. |
| Código de confirmación | Exactamente los dígitos del código OTP. |
| Código de invitación | 6 caracteres A-Z y 0-9 (se pasa a mayúsculas). |
| Nombre de persona / hogar | 1 a 60 caracteres, sin solo espacios. |
| Nombre de tienda / grupo / lista | 1 a 80 caracteres. |
| Nombre de producto | 1 a 120 caracteres. |
| Marca | Hasta 60. Dirección y descripción de promoción: hasta 200. |
| Código de barras | Opcional; solo dígitos, de 8 a 14. |
| Todos los textos | Sin caracteres de control (saltos de línea, tabuladores, `\u0000`). Se aceptan tildes, ñ, emojis y signos. |
| Precio | Mayor que 0 y hasta $100.000.000. Se escribe en formato colombiano (`4.500`, `4.500,50`). Se rechaza `1e9`, `NaN`, `Infinity`, letras y negativos. |
| Campos de cantidad | Solo números, máximo 3 caracteres (hasta 999). Mientras se escribe se quitan letras, signos y el "-"; el punto se toma como coma decimal. Si la IA lee 1000 g o 1000 ml, se pasa a 1 kg o 1 l. |
| Cantidad de producto | Mayor que 0 y hasta 999. No se aceptan negativos (`-2`) ni cero. |
| Cantidad en la lista | Mayor que 0 y hasta 999; unidades a comprar de 1 a 999. |
| Presupuesto mensual | Mayor que 0 y hasta $1.000.000.000. |
| Umbral de alerta | 1 % a 90 % en la app; la base acepta hasta 100 %. |
| Promociones | Descuento entre 0 % y 100 %; el 2x1 no lleva valor; "n por valor" pide 2 a 999 unidades; la fecha final no puede ser anterior a la inicial. |

## 2. Por qué la inyección SQL y el HTML no hacen daño

- **Inyección SQL** (`'; DROP TABLE productos; --`): la app nunca arma SQL con texto del usuario. Supabase (PostgREST) envía los valores como parámetros, así que ese texto se guarda tal cual como nombre de producto y la tabla sigue existiendo (casos T09, T43, T48 y T58).
- **HTML o script** (`<script>alert(1)</script>`): React Native muestra el texto, no lo ejecuta. En el PDF exportado el texto se escapa antes de armar el HTML (`src/lib/exportarLista.ts`, probado en `exportarLista.test.ts`).
- **Identificadores falsos** (`1 OR 1=1` en lugar de un id): la base exige UUID y responde error 22P02 (T42).

## 3. Pruebas unitarias (capa 1)

`npm test` corre 365 pruebas en 12 archivos; todas pasan (2026-12-02). Las de validación están en `src/lib/validacion.test.ts` (195 casos), agrupadas por tema: textos, correos, contraseñas, números, códigos y promociones. Incluyen vacío, solo espacios, justo en el límite, límite + 1, 10.000 caracteres, emojis, tildes, inyección SQL, HTML y caracteres de control.

Las demás pruebas cubren el optimizador de la lista, el comparador, las promociones, la lectura de etiquetas con IA, las alertas, las estadísticas, terminar compra y la exportación.

## 4. Pruebas de robustez de la base (capa 2)

`scripts/97_pruebas_robustez.sql` actúa como un usuario real con sesión iniciada e intenta 57 operaciones malas o malintencionadas, más una comprobación final. Cada caso tiene un código esperado:

- `23514`: lo rechaza una regla CHECK.
- `22P02` / `22007`: el tipo de dato es inválido.
- `23502`: falta un dato obligatorio.
- `P0001` / `P0002` / `22023`: lo rechaza la función (RPC).
- `00000`: se acepta, porque es válido.

El script **revierte todo** al final: no deja datos.

| Momento | Resultado |
|---|---|
| Antes de la migración de límites (2026-12-02) | **29 de 49 pasan** (antes de agregar T49–T54). La base aceptaba nombres vacíos o de 10.000 caracteres, saltos de línea, precios de 1e30 o NaN, presupuestos absurdos y umbrales del 500 %. |
| Después de la migración (2026-12-02) | **55 de 55 pasan.** |
| Con el tope de 999 en cantidades (migración `20261202000100_cantidades_hasta_999.sql`) | **58 de 58**: pasaron los 55 anteriores y los 3 nuevos (T55–T57). |

Los casos se agrupan así:

- Textos: T01 a T17.
- Números: T18 a T41.
- Identificadores y RPC: T42 a T48.
- Cantidades negativas o en cero: T49 a T54 (por ejemplo, leche con cantidad -2, o 0 unidades a comprar).
- Cantidades de máximo 3 cifras: T55 a T57 (999 se acepta; 1000 se rechaza en producto y en lista).
- Comprobación final: T58, la tabla productos sigue existiendo después del intento de inyección.

## 5. Seguridad entre hogares (capa 3)

`scripts/98_pruebas_rls.sql` (semana 3) comprueba con dos usuarios de hogares distintos lo siguiente:

- Ninguno ve las tiendas, productos, precios, miembros ni invitaciones del otro.
- No puede insertar, editar ni borrar en el hogar ajeno.
- No puede agregarse a otro hogar.
- Un usuario sin sesión (`anon`) no lee nada.

## 6. Pruebas manuales de punta a punta

Se hicieron en vivo con dos cuentas del mismo hogar en dos navegadores (ver `DEVLOG.md`):

- Registro, confirmación por código y recuperación de contraseña.
- Precio por foto con IA (20 etiquetas reales).
- Lista compartida en tiempo real.
- Alertas de precio mínimo y de promoción nueva.
- Terminar compra con cálculo de ahorro.
- Estadísticas.

**Pendiente (semana 8):** pruebas con usuarios reales según TRD §6.
