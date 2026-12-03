# DEVLOG — MercApp

Historial de sesiones de trabajo. Una entrada por sesión, la más reciente arriba.
Formato: fecha — semana del cronograma, entregable, estado, hecho, pendiente, decisiones/bloqueos.

## 2026-12-02 — Pruebas de robustez y validación de datos (semana 8)

- **Validación en la app:** `src/lib/validacion.ts` concentra los límites (`LIMITES`) y los validadores. Todos los formularios tienen `maxLength` y validan antes de enviar.
  - Contraseña nueva: 8 a 72 caracteres, con letras y números. Login: solo no vacía y máximo 72 bytes.
  - Cantidades negativas o en cero: rechazadas con el mensaje "debe ser mayor que cero".
- **Límites en la base:** migración `20261202000000_limites_de_datos.sql`, aplicada.
  - Reglas CHECK de largo y sin caracteres de control en todos los textos.
  - Topes de precio ($100 millones), cantidades, unidades (999), presupuesto ($1.000 millones) y umbral (100 %).
  - Los datos existentes ya cumplían. Los avisos de seguridad no cambian.
- **Pruebas:**
  - `npm test`: 346 de 346.
  - `scripts/97_pruebas_robustez.sql`: 29/49 antes de la migración y 55/55 después.
  - El detalle para el asesor está en `docs/PRUEBAS.md`.
- **Cantidades de máximo 3 cifras:** los campos de cantidad quitan letras y signos mientras se escribe y cortan a 3 caracteres, también al pegar. Si la IA lee 1000 g o 1000 ml, se pasa a 1 kg o 1 l. La base exige lo mismo con `20261202000100_cantidades_hasta_999.sql`, ya aplicada: cantidad de producto y de lista hasta 999. Script de robustez: 58/58.
- **Pendiente de la usuaria:** subir a 8 el mínimo de contraseña en Supabase Auth (Providers → Email). Activar "Leaked password protection" es opcional.

## 2026-11-23 — Cierre de semanas 6 y 7
**Entregable:** medición del acierto de la IA con fotos reales y semana 7 completa (promociones, alertas, lista compartida, terminar compra, presupuesto y estadísticas).
**Estado:** semanas 6 y 7 cerradas con sus criterios de salida comprobados en vivo. Siguen una semana atrasadas respecto al cronograma.

### Hecho
- **Migraciones de la semana 7**, corridas por la usuaria en el SQL Editor el 2026-11-19 y probadas en una transacción que se deshizo:
  - `alertas_en_la_base`: las alertas se generan con triggers en `precios` y `promociones`, más un `pg_cron` diario para "promo por vencer". Ya no usan pg_net ni Vault y respetan `alertas_config` (sin fila = activa, umbral 10 %). `v_promociones_vigentes` usa la fecha de Bogotá.
  - `terminar_compra`: RPC transaccional que crea `compras` y `compra_items` por tienda, calcula el ahorro frente a la tienda de referencia y cierra la lista. `v_estadisticas_mes` agrupa por mes de Bogotá.
- **Cuatro ramas unidas a `main`:**
  - `feature/promociones`: registrar y listar promociones, chip naranja en comparador y detalle de producto.
  - `feature/lista-compartida`: Realtime, estados por ítem y pantalla "Terminar compra".
  - `feature/alertas`: campana con contador en vivo, bandeja y configuración por tipo y umbral.
  - `feature/presupuesto-estadisticas`: barra en Inicio, presupuesto (solo el admin lo edita) y estadísticas con gráfica de 6 meses.
- **Pruebas:** 170 pruebas pasan y el typecheck sale limpio.
- **Acierto de la IA con 20 fotos reales** (Éxito, 23/11), pasadas por la app (Escanear → leer-etiqueta). La medición se hizo comparando con lo que dice cada etiqueta; los precios no se guardaron.
  - **Leídas:** 17 de 20. Las 11 y 19 fallaron por 503 de Gemini (ya con el reintento) y la 20 se quedó sin cupo del plan gratis.
  - **De las 17 leídas:** precio 17/17, nombre 17/17, marca 17/17 y presentación 16/17. La foto 13 leyó 500 g del empaque y la etiqueta de la góndola decía 450 g.
  - **Contando las 20:** precio correcto 85 % y registro completo correcto 80 %.
  - **Foto 3 (Chocolisto):** había precio normal ($27.050) y precio de promoción ($18.900); la IA tomó el de promoción, que es el que se paga.
  - **Tienda:** solo se detectó en la foto 10 (Éxito, correcto), porque las etiquetas de góndola no traen la tienda.
  - **Sugerencias:** algunas sobran, por ejemplo "arroz blanco" para el pan.
- **Criterio de salida de la semana 7, comprobado en vivo** con las dos cuentas de "mi casa" en dos pestañas (`localhost` y `127.0.0.1`):
  - Lo que se agrega o marca en una cuenta aparece en la otra sin recargar.
  - Un precio más barato generó la alerta "precio más bajo" con el contador en ambas cuentas.
  - Una promoción 2x1 generó "promo nueva".
  - "Terminar compra" registró $4.300 con ahorro de $300 frente a Éxito y la lista quedó cerrada; las estadísticas lo muestran.
- **Corrección:** en la web, salir de la confirmación con el "atrás" del navegador no borraba la foto subida (`beforeRemove` no se dispara). Ahora también se borra al desmontar la pantalla (`532c231`). Se comprobó en vivo.

### Pendiente
- Reintentar las fotos 11, 19 y 20 cuando haya cupo de Gemini.
- La semana 8 pide medir con ≥50 fotos; el cupo gratis de Gemini se agota rápido, así que conviene repartir la medición en varios días.
- **"Terminar compra" sin optimizar:** si la lista no se optimizó y el ítem no tiene producto preferido, no deja elegir el producto y lo deja fuera. Hay que optimizar antes; conviene permitir elegirlo ahí.
- **Datos de prueba en "mi casa":** precio de leche $4.300, compra de $4.300, promo 2x1 de leche en Éxito, alertas, el precio de arroz de la semana 6 y unas 23 fotos de prueba en el bucket `etiquetas` que quedaron antes de la corrección. Se borran si la usuaria lo aprueba.
- Aviso en "Optimizar" cuando la lista supera lo que queda del presupuesto (APP_FLOW §8).
- Probar en un celular la cámara y "Compartir o imprimir lista".

### Decisiones
- **Alertas generadas en SQL**, sin Edge Function: en la app no hacen falta push ni secretos, y registrar un precio nunca falla por culpa de una alerta.
- **Cada precio genera como mucho una alerta por persona**, la de mayor prioridad que tenga activa: precio mínimo > más barato en otra tienda > bajada o subida.
- **Ahorro honesto:** se cuentan solo los productos que tienen precio en la tienda de referencia. Puede salir 0 o negativo, y así se muestra.

## 2026-11-19 — Inicio de semanas 6 y 7
**Entregable:** preparación (Ola 0) para foto con IA, exportar lista, promociones, alertas, lista compartida, presupuesto y estadísticas.
**Estado:** en curso.
**Atraso registrado:** el cronograma va una semana atrasado. La semana 6 cerraba el 15 de noviembre y empieza el 19; las semanas 6 y 7 se trabajan juntas.

### Hecho
- Rediseño con Merqui unido a `main` (`22d1fa0`), solo local.
- API key de Gemini guardada por la usuaria como secreto `GEMINI_API_KEY` de Edge Functions.
- **Semana 6 implementada** (tres ramas en paralelo, unidas a `main`):
  - Foto → confirmación → precio: `app/(tabs)/escanear.tsx`, `app/precios/confirmar-foto.tsx`, `src/hooks/useLecturaEtiqueta.ts`. Cámara o galería, compresión a 1600 px, subida al bucket `etiquetas`, punto de confianza por campo, tienda y producto sugeridos, fecha del EXIF. Si la IA falla, formulario a mano sin perder la foto; si se cancela, la foto se borra.
  - Edge Function `leer-etiqueta` (modelo `gemini-3.6-flash`, salida JSON con esquema, confianza propia además de la del modelo, un reintento si Gemini responde 503). Contrato en `supabase/functions/_shared/etiqueta.ts`.
  - Migraciones `sugerir_productos` / `sugerir_tienda` (aplicadas) y ajuste `sugerencias_sin_tildes`: "ÉXITO" no encontraba "exito la central" (similitud 0,15); ahora se compara sin tildes y por palabra, y solo se sugieren productos con similitud ≥ 0,3.
  - "Compartir o imprimir lista" en Mi lista (`src/lib/exportarLista.ts`).
  - `scripts/12_acierto_ia.sql`: porcentaje de acierto por campo.
- **Criterio de salida de la semana 6 comprobado en vivo** en la web: etiqueta de prueba (arroz blanco Diana 500 g, $4.500, Éxito) leída con todos los campos correctos y confianza ≥ 0,99, tienda y producto sugeridos, precio guardado con `origen = 'foto'`. El primer intento recibió 503 de Gemini y la app pasó a registro manual como se esperaba.

### Pendiente
- Medir acierto con ≥20 fotos reales tomadas con el celular y correr `scripts/12_acierto_ia.sql`.
- Probar en un celular la cámara y el PDF de la lista compartida.
- Observado: en la web, mientras el navegador pasa de oculto a visible, la app recarga perfil y hogares varias veces (eventos de sesión de Supabase). No viene de este trabajo; revisar si molesta.

### Decisiones
- **Fotos con Gemini Flash multimodal** y no OCR clásico: entiende la etiqueta y devuelve nombre, marca, presentación y precio con confianza por campo; el usuario confirma antes de guardar.
- **`expo-image-picker` en vez de `expo-camera`:** permite cámara o galería y funciona en la web para la demostración.
- **Alertas dentro de la app** (tabla `notificaciones` + Realtime). Push hasta la semana 8, con el APK.
- "Terminar compra" va como función en la base (transaccional).

## 2026-11-09 — Rediseño con Merqui (fuera del cronograma semanal)
**Entregable:** login con la mascota Merqui y tutorial animado de primera entrada.
**Estado:** en la rama `feature/diseno-login`. Trabajo adicional pedido para la presentación.

**Semana 5 cerrada:** criterio de salida comprobado en vivo con 3 necesidades (arroces, leches, carne molida). Una sola tienda: $26.850, ahorro $350. Varias tiendas: $26.300, ahorro $900.

### Hecho
- **Login:** diseño nuevo, fuentes Nunito y Caveat, colores `marca` y controles en `src/components/marca/`. Las demás pantallas conservan el estilo anterior hasta migrarlas.
- **Tutorial (`app/tutorial.tsx`):** 5 pasos con Merqui animado, barra de progreso, opción de saltar y confeti al final. Solo muestra funciones que ya existen.

- **Empezar una lista nueva** en Mi lista: cierra la lista activa (`estado = 'cerrada'`) sin borrarla, para no perder el historial de listas que pide APP_FLOW. El siguiente ítem crea la lista nueva.

### Decisiones
- **"Continuar con Google" queda fuera:** la app no tiene ese inicio de sesión.
- **El tutorial se recuerda en la cuenta** (`user_metadata.tutorial_visto`) y no en el dispositivo, sin cambiar el esquema. Antes de mostrarlo se confirma con el servidor, porque una sesión guardada puede ser anterior a haberlo visto en otro dispositivo. Sin conexión no se muestra.
- Las cuentas existentes también lo verán una vez.
- Punto de restauración: etiqueta local `primera`.

- **Toda la app con el estilo Merqui:** colores globales en `tailwind.config.js` y `src/theme/colors.ts`; las clases de peso (`font-bold`, etc.) ahora usan las familias de Nunito; botones, campos y estados vacíos en `src/components/ui.tsx`; encabezado con Merqui en cuenta y hogar (`PantallaMerqui`). Reemplaza la paleta y la tipografía de DESIGN_BRIEF §2 y §3. Sin cambios de lógica ni de Supabase.

### Pendiente
- Probar el tutorial completo con una cuenta real y en un celular.
- Actualizar `docs/DESIGN_BRIEF.md` con la paleta y tipografía nuevas.
- Revisar el rediseño en un celular.

## 2026-11-08 — Cierre de semanas 3 y 4, y semana 5 (2 al 8 de noviembre)
**Entregable:** comparador, lista de mercado optimizada y sustitución de productos.
**Estado:** semanas 3 y 4 cerradas con prueba en vivo. Semana 5 implementada y desplegada, probada en vivo con 2 necesidades; el criterio de ≥3 se comprobó el 2026-11-09 (ver entrada de esa fecha). Alcance de la presentación: hasta la semana 5.
**Atraso registrado:** del 26 oct al 6 nov no hubo actividad; las semanas 4 y 5 se hicieron juntas entre el 6 y el 8 de noviembre. El cronograma (`.xlsx`) no estaba en el Escritorio: se usó `docs/IMPLEMENTATION_PLAN.md`. También quedan registrados aquí los commits de web/UI del 26 oct (`4718e2e`, `ef127c0`, `0835d09`, `bb21b74`, `cda4c18`), que no estaban en la bitácora.

### Hecho
- **Semana 3:** recuperar contraseña por código (`restablecer.tsx`); el `Gate` ya no manda a onboarding por un fallo de carga; errores siempre en español (`src/lib/errores.ts`); aviso si el correo ya tiene cuenta. `scripts/11` y `BACKEND_SCHEMA.md` alineados con lo implementado.
- **RLS probado con usuarios reales** (`scripts/98_pruebas_rls.sql`): 8 casos, todos correctos, sin dejar cambios.
- **Correo:** SMTP propio con Brevo y plantillas con `{{ .Token }}`. El proyecto genera códigos de **8 dígitos** (`src/lib/codigo.ts`): el ajuste de longitud no estaba disponible en el panel.
- **Base de datos en la app:** convención en `docs/CONVENCION_DATOS.md` y hooks por dominio en `src/hooks/`.
- **Semana 4:** tiendas, productos y grupos, precio manual, `v_precio_actual` en los detalles.
- **Semana 5:** comparador por producto y grupo, historial con gráfica, sustitución, Mi lista, optimizador puro con Vitest (`supabase/functions/_shared/optimizador.ts`), Edge Function `optimizar-lista` desplegada y pantalla con los dos escenarios.
- **Verificación:** `npm run typecheck` en verde y 58 pruebas pasando. Dos revisiones integrales con sus correcciones.

### Decisiones
- **Gráfica con `react-native-svg`** en vez de `victory-native`: la versión 43 exige Skia ≥2.15.1, sin publicar, y no corre directo en web (registrado en TRD).
- **Coordenadas de tienda (`lat`/`lng`) fuera de esta entrega:** requieren `expo-location` y APP_FLOW no define selector. La dirección va como texto.
- **Ahorro en modo promedio:** se promedia por ítem, no por total de tienda; solo difiere con cobertura parcial. Pendiente alinear con PRD §6.
- La función corre siempre como el usuario, con RLS; no usa la llave de servicio.

### Pendiente
- `supabase migration repair` para registrar las 4 migraciones; el historial remoto sigue vacío.
- Activar la protección de contraseñas filtradas en Auth. Los otros 5 avisos de seguridad son intencionales.
- Revocar las claves de Brevo expuestas durante la configuración.
- Conocido, sin corregir: `aplicarEscenario` no es transaccional; no hay índice único para una sola lista activa por hogar; `lista_items.sustituto_id` sin `on delete`; un fallo al leer la sesión sin red lleva a login.
- Semanas 6 a 9 sin empezar, fuera del alcance de la presentación.

## 2026-10-26 (tarde) — UX de autenticación (semana 3, continuación)
**Hecho:**
- **Avisos en la app (toasts):** `src/providers/ToastProvider.tsx` — banner animado arriba, éxito (verde) / error (rojo) / info; `useToast()` con `success/error/info`. Montado en `app/_layout.tsx`. Reemplaza los `Alert.alert` (que no se ven en web).
- **Confirmación por código (OTP) en vez de enlace:** nueva pantalla `app/(auth)/confirmar.tsx` (código de 6 dígitos → `supabase.auth.verifyOtp({ type: 'signup' })`, con reenviar). El registro, al no haber sesión, manda a `/(auth)/confirmar` con el correo. Login detecta "correo sin confirmar" y también lleva ahí.
- **Mensajes claros** en login / registro / recuperar / onboarding de hogar: "¡Bienvenido!", "Correo o contraseña incorrectos", "Ese correo ya tiene cuenta", "¡Hogar creado!", "¡Te uniste al hogar!", etc. Verificado en web (toast de error y pantalla de código renderizan); typecheck en verde.

**Pendiente (dashboard, lo hace la usuaria):** para que el código llegue, la plantilla de correo **"Confirm signup"** debe incluir `{{ .Token }}` (hoy solo trae el enlace). Durante pruebas hay límite de correos/hora y 429 en el endpoint de auth por tanto ensayo.

## 2026-10-26 — Semana 3 (19 al 25 de octubre)
**Entregable de la semana:** Creación de la base de datos y del registro de usuarios.
**Estado:** código de la app completo y verificado (typecheck + bundle de Metro); migraciones de correcciones aplicadas y advisors limpios; publicado en GitHub. Falta probar la app en vivo y las pruebas de RLS con usuarios reales.

### Hecho hoy
- **Proyecto Expo creado en la raíz del repo** (SDK 58, React Native 0.88, Expo Router, NativeWind 4, TypeScript). `package.json`, `app.json`, `babel.config.js`, `metro.config.js`, `tailwind.config.js` (tokens del Design Brief), `global.css`, `tsconfig.json` (alias `@/*`), `.env.example`. `.npmrc` con `legacy-peer-deps=true` (conflicto de parche react/react-dom en las deps web de expo-router).
- **Estructura:** `app/(auth)` (login, registro, recuperar), `app/(onboarding)/hogar`, `app/(tabs)` (inicio, comparar, escanear, lista, tiendas) + `app/selector-hogar` (modal). `src/lib/supabase.ts`, `src/types/database.types.ts`, `src/theme/colors.ts`, `src/components/ui.tsx` + `EncabezadoHogar`, `src/providers/AuthProvider.tsx`.
- **Auth y hogares (act. 20–24):** cliente supabase-js con AsyncStorage; `AuthProvider` lleva sesión + perfil + hogares y redirige (Gate en `_layout`): sin sesión → `(auth)`, sin hogar → `(onboarding)`, con hogar → `(tabs)`. Login, registro (con `nombre` en metadata para `fn_nuevo_usuario`), recuperación de contraseña, cierre de sesión. Crear hogar / unirse con código vía RPC `crear_hogar` / `unirse_hogar`; selector de hogar con cambio de hogar activo, invitación (`generar_invitacion` + Share) y salir. Tab bar de 5 destinos con botón de cámara central y estados vacíos (act. 19).
- **Migraciones (act. 16):** los scripts `01`–`10` pasaron a `supabase/migrations/` (`20261019000000_esquema_inicial`, `..000100_semilla_categorias`, `20261026000000_alertas_corregidas`).
- **Correcciones de advisors (act. 17) — APLICADAS:** `20261026000000_alertas_corregidas.sql` (pg_net a `extensions`, `revoke execute` a `fn_llamar_enviar_alertas`/`fn_revisar_alertas`) y `20261026000100_correcciones_advisors.sql` (`search_path` en `fn_tocar_lista_item`; `revoke execute` a `anon`/`public` en `es_miembro`/`es_admin` y a todas las funciones de trigger; políticas de `perfiles`, `hogar_miembros`, `precios`, `alertas_config`, `notificaciones` con `(select auth.uid())`; índices para las 19 FK). Aplicadas por las estudiantes desde el SQL Editor (por eso `list_migrations` sigue vacío). Advisors después: seguridad solo quedan 5 (RPC `crear_hogar`/`generar_invitacion`/`unirse_hogar` y helpers `es_miembro`/`es_admin`, **intencionales**: las llama la app o las usan las políticas RLS, que requieren EXECUTE para `authenticated`); rendimiento solo `unused_index` (INFO, normal con la base vacía).
- **Tipos de BD regenerados** desde el proyecto activo con `npm run db:types`: `src/types/database.types.ts` ahora cubre las 16 tablas, 4 vistas y RPC con sus relaciones (antes estaba a mano con solo lo de la semana 3). Typecheck en verde.
- **GitHub:** publicado en `camilahdez99/MercApp` rama `main` — `c104cea` (estructura inicial + semana 3) y `60a0251` (tipos regenerados). `.gitattributes` (LF) y `.npmrc` (`legacy-peer-deps`) añadidos.
- **Verificación:** `npm run typecheck` en verde; `npx expo export --platform android` empaqueta sin errores (bundle de 5MB, 45 assets). Se resolvieron en el camino: versiones del SDK con `expo install`, `babel-preset-expo` y `react-native-worklets` faltantes (Reanimated 4 usa `react-native-worklets/plugin`, que `babel-preset-expo` añade solo → se quitó el plugin manual del `babel.config`).

### Pendiente para la próxima sesión
- Poner la `anon key` real en `.env` (plantilla en `.env.example`) para correr la app.
- **Pruebas de RLS (act. 25)** con usuarios reales: registro, login y que cada hogar solo vea sus datos. El esquema ya se validó en PGlite en la semana 2.
- Probar la app en vivo (Expo Go / emulador): el criterio de salida de la semana (registrarse → crear/unirse a hogar → cambiar de hogar → tab bar).
- Si en algún momento se usa el CLI de Supabase, registrar el estado con `supabase migration repair --status applied` (las migraciones del esquema base y las dos de correcciones ya están aplicadas a mano, por eso el historial del CLI está vacío).
- Semana 4 (26 oct–1 nov): módulo de tiendas y productos.

### Decisiones o bloqueos
- Decidido: Expo Router + NativeWind; `AuthProvider` como única fuente de verdad de sesión/hogar; tipos de BD generados desde Supabase; `legacy-peer-deps` a nivel de proyecto.
- Los 5 advisors de seguridad que quedan (RPC de hogares + `es_miembro`/`es_admin`) se dejan a propósito: son funciones que `authenticated` debe poder ejecutar (la app o las políticas RLS). No son un pendiente.

## 2026-10-16 — Semana del 12 al 18 de octubre
**Entregable de la semana:** Requerimientos, diseño de la base de datos y bocetos de pantallas.
**Estado:** completo, salvo la sección 3 del Word de requerimientos (hallazgos con familias), que aportan las estudiantes

### Hecho hoy
- FTG con prototipos: nueva sección "PROTOTIPOS DE PANTALLAS:" antes de REFERENCIAS, con el formato de la FTG (título Arial 14 negrita, texto Arial 11 justificado), dos párrafos de introducción y las 20 pantallas en cuadrícula de 3 por fila. Pasó de 5 a 10 páginas. Guardada como `Desktop/FTG_completa_v3.docx` (la v2 estaba abierta en Word); copia + PDF en `docs/referencias/`.
- Scripts SQL de Supabase en `scripts/` (01–09 para la semana 3, 10 para alertas en la semana 7, 99 de verificación) + README con orden de ejecución. Validados en PGlite con pruebas de RLS entre hogares. Se corrigió un hueco: los triggers de "mismo hogar" no saltaban con datos invisibles por RLS (ahora `security definer` + `is distinct from`).
- Proyecto Supabase `dglxvtxsmqzrotumdwan` creado y servidor MCP `supabase` conectado (`.mcp.json`). Revisión de solo lectura (no se cambió nada en la base): el esquema **ya estaba aplicado a mano** (SQL Editor), scripts 01–09 **y también el 10**.
  - OK: 16 tablas con RLS activa y políticas (1–3 c/u), 4 vistas con `security_invoker=true`, RPC `crear_hogar` / `generar_invitacion` / `unirse_hogar` / `es_miembro` / `es_admin`, 12 categorías, bucket `etiquetas` privado (5 MB, solo imágenes) con política `etiquetas_rw`, Realtime en `lista_items`, `listas` y `notificaciones`, trigger `trg_nuevo_usuario` en `auth.users`.
  - Del script 10 (semana 7) quedaron: `pg_net` y `pg_cron`, `fn_llamar_enviar_alertas`, `fn_revisar_alertas`, trigger `trg_precio_nuevo` en `precios` y cron `revisar-promos-por-vencer` (13:00 UTC, activo). **Vault está vacío** (no hay `url_enviar_alertas` ni `service_role_key`).
  - Historial de migraciones vacío (`list_migrations` = []), porque no se aplicó con migraciones.
  - Advisors de seguridad (WARN): `fn_tocar_lista_item` sin `search_path` fijo; `pg_net` instalada en `public`; funciones `security definer` ejecutables por `anon` (`es_miembro`, `es_admin`, `fn_nuevo_usuario`, funciones de validación y `fn_revisar_alertas`), lo que contradice el ajuste 4 del README (RPC solo para `authenticated`). Las RPC ejecutables por `authenticated` son esperadas.
  - Advisors de rendimiento: 7 políticas con `auth.uid()` sin `(select ...)` (`perfiles`, `hogar_miembros`, `precios`, `alertas_config`, `notificaciones`); 19 FK sin índice (INFO); índices sin uso (normal, la base está vacía).

### Pendiente para la próxima sesión
- Lo mismo de la entrada del 2026-10-15 (ya no hace falta crear el proyecto Supabase ni migrar el esquema).
- **Decidir qué hacer con el script 10 aplicado antes de tiempo.** Sin los secretos en Vault, `trg_precio_nuevo` llama a `net.http_post` con URL nula en cada `insert` en `precios`; probablemente falle y bloquee el registro de precios. El cron diario también fallará. Opciones: quitar trigger, cron y funciones hasta la semana 7, o cargar los secretos cuando exista `enviar-alertas`. Probar un `insert` en `precios` antes de usar la app.
- Corregir advisors de seguridad en los scripts y en la base: `revoke execute ... from public, anon` en las funciones `security definer`, `set search_path` en `fn_tocar_lista_item`, `pg_net` en el esquema `extensions`.
- Optimizar políticas con `(select auth.uid())` y, si conviene, índices para las FK.
- Historial de migraciones: cuando se use Supabase CLI, registrar el estado actual (`supabase db pull` o `supabase migration repair`) para no reaplicar los scripts.

- `scripts/10_alertas_semana7.sql` corregido **solo en el archivo** (no se reaplicó en la base): sin secretos en Vault se omite la llamada con un WARNING, y los errores al encolarla también se capturan; `pg_net` va en `extensions`, se aplica `revoke` a `fn_revisar_alertas` y el script es idempotente. Correrlo en Supabase resolvería el riesgo de `trg_precio_nuevo`.
- Diagrama ER del esquema real para informes: `docs/diagramas/er_mercapp.png` (fuente HTML en `docs/diagramas/er_mercapp.html`).

### Decisiones o bloqueos
- Decidido: no tocar la base por ahora; solo se documentó el estado.

## 2026-10-15 — Semana del 12 al 18 de octubre
**Entregable de la semana:** Requerimientos, diseño de la base de datos y bocetos de pantallas.
**Estado:** completo, salvo la sección 3 del Word (hallazgos con familias), que aportan las estudiantes

### Hecho hoy
- Lectura de los docs, el KICKOFF, la FTG y el documento de requerimientos del profesor (copiados en `docs/referencias/`).
- `git init` en `MercApp` (rama `main`), remoto `origin` = github.com/camilahdez99/MercApp (vacío), `.gitignore`. Sin commits ni push todavía.
- PRD v2: decisiones de modelo, alcance ajustado al PDF del profesor, trazabilidad con sus 13 módulos, decisiones pendientes.
- BACKEND_SCHEMA v2: catálogo por hogar, `grupos_equivalencia`, lista por necesidad genérica, `compra_items`, presupuesto, `hogar_activo_id`, promociones con `cantidad_requerida`, vistas `security_invoker`, `fecha_ultimo_cambio`, RLS completa, funciones `crear_hogar`/`generar_invitacion`/`unirse_hogar`, triggers de consistencia, Storage, alertas con Vault, diagrama ER en Mermaid.
- Esquema validado en Postgres 16 (PGlite): todo el SQL corre y las pruebas de RLS entre hogares pasan.
- TRD v2 (IA, algoritmo de `optimizar-lista`, cierre de compra), APP_FLOW v2, DESIGN_BRIEF (componentes nuevos), IMPLEMENTATION_PLAN alineado semana a semana al cronograma.
- D-1 resuelta: ahorro frente a la "tienda de referencia" (la más usada en 90 días → favorita → promedio de una tienda), solo con ítems que tengan precio en ambos lados.
- D-2 resuelta: sustitución → S5; exportar/imprimir → S6; presupuesto y estadísticas → S7. La FTG se actualizó con la columna "Semana N" (`Desktop/FTG_completa_v2.docx`; el original estaba abierto en Word y no se sobrescribió).
- `v_historial_resumen`: "anterior" = último precio distinto (validado: 5.000 → 5.400 da +8 % aunque el 5.400 se repita).
- Wireframes HTML de 20 pantallas en `docs/wireframes/index.html`.
- Entregable Word `docs/entregables/Semana2_Requerimientos_MercApp.docx` (+ PDF, 26 págs): 45 RF, 14 RNF, 14 RN, 9 HU, ER (Mermaid renderizado), diccionario, prototipos, trazabilidad con [P2–P17] y cronograma.

### Pendiente para la próxima sesión
- Semana 3 (19–25 oct): crear proyecto Supabase (falta URL y anon key), proyecto Expo, migración del esquema, auth y hogares.
- Las estudiantes: completar la sección 3 del Word (conversaciones con familias / apps similares) y revisar el documento antes de enviarlo al asesor.
- Commit inicial y push (cuando las estudiantes lo aprueben).
- Actualizar el calendario del `KICKOFF_PROMPT.md` (Desktop) con el nuevo cronograma.

### Decisiones o bloqueos
- Decidido: Word para el entregable, wireframes en HTML, ER en Mermaid, catálogo por hogar, varios hogares por usuario, sin libra (g/kg/ml/l/und), "und" dividido por cantidad, lista por necesidad genérica, presupuesto simple, tabla compras + compra_items.
- FTG: la sección Herramientas aún dice "Figma para prototipos y Google Docs para documentación"; en la práctica se usaron wireframes HTML y Word. Decidir si se ajusta.
- FTG: el presupuesto quedó en el cronograma (S7) pero no aparece en la lista de alcance de la FTG.
- Antes de la semana 3: proyecto Supabase creado.

