# Repasos — FIUBA Anki Distribuidos

Resumen técnico del proyecto: qué es, cómo maneja los datos local y remotamente, y qué mejoras quedan pendientes.

## 1. Qué es

Aplicación de repaso espaciado (estilo Anki) para dos usuarios fijos, **Tania** y **Santiago**, que comparten un mazo global de tarjetas pero mantienen su propio progreso de repaso individual. Pensada para uso personal/doméstico, no para escala.

- **Stack**: React 18 + Vite 5, sin router ni state manager externo (todo vive en `App.jsx` vía hooks).
- **Backend**: Supabase (Postgres + Realtime), accedido desde el cliente con la `anon key` (sin backend propio).
- **Persistencia local**: `localStorage` del navegador, como caché y como cola de reintento.

## 2. Arquitectura de datos

### Tablas remotas (Supabase)

| Tabla | Contenido | Notas |
|---|---|---|
| `users` | `username`, `created_at` | Solo dos filas fijas: `Santiago`, `Tania`. No se crean ni modifican desde el cliente. |
| `cards` | `id`, `deck`, `front`, `back`, `user_name` (autor), `updated_at` | Mazo global, visible para ambos usuarios. |
| `user_progress` | `card_id`, `user_name`, `due`, `interval`, `again_count`, `hard_count`, `easy_count`, `updated_at` | Progreso de repaso **por usuario y por tarjeta**. Clave única `(card_id, user_name)`. |

### Claves de `localStorage`

| Clave | Contenido |
|---|---|
| `anki_username_v1` | Usuario activo (`tania` / `santiago`, en minúscula internamente). |
| `anki_cards_v1` | Caché completa de tarjetas + progreso normalizado del usuario activo. |
| `anki_pending_syncs_v1` | Cola de operaciones (`upsert`/`delete`) que no se pudieron confirmar contra Supabase. |
| `anki_current_deck`, `anki_active_view` | Preferencias de UI (mazo y pestaña activa). |

## 3. Manejo de datos local

- **Write-through**: toda escritura (`syncSaveCard`, `syncDeleteCard`) se guarda primero en `localStorage` de forma síncrona, y recién después se intenta propagar a Supabase. La UI nunca espera a la red para reflejar un cambio.
- **Fallback de lectura**: si Supabase no responde al cargar (`loadCards`), se cae automáticamente a `loadLocalCards`, que lee la última copia cacheada.
- **Sin backend cuando falta configuración**: si no hay `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`, `supabase` queda en `null` y la app opera 100% local, sin romperse.
- **Validación de usuario local**: al arrancar, se verifica que el nombre guardado sea uno de `VALID_USERS` (`tania`/`santiago`). Si no coincide (corrupto, vacío, otro valor), se limpia y se manda a la pantalla de inicio.

## 4. Manejo de datos remoto

- Todas las lecturas usan `select('*')` sin paginar (aceptable al volumen actual de un proyecto de 2 usuarios).
- Las escrituras usan `upsert` (evita distinguir insert/update) sobre `cards` y `user_progress`.
- No hay autenticación real: los "usuarios" son dos botones fijos, y el acceso a Supabase se hace con la `anon key` sin Row Level Security granular visible desde el cliente.

## 5. Tolerancia a fallos

- **Cola de pendientes** (`anki_pending_syncs_v1`): si una escritura falla (offline o error de red/servidor), la operación se encola en vez de perderse. Cada operación guarda `actingUser` (quién la originó), para no atribuir progreso al usuario equivocado si hubo un cambio de usuario offline antes de que la cola se vaciara.
- **Reintento automático**: la cola se intenta vaciar (`syncPendingOperations`) al recuperar conexión (`online` event), al iniciar si `navigator.onLine`, y antes de cada `loadCards`.
- **"Borrar caché" seguro**: antes de limpiar `localStorage`, se intenta sincronizar lo pendiente; si queda algo sin confirmar, se pide confirmación explícita en vez de perderlo en silencio.
- **Indicador visible de estado**: barra fija arriba de todo (`syncbar`) que muestra conexión (🟢/🔴) y cantidad de cambios pendientes de sincronizar.

## 6. Sincronización y consistencia

- **Last-Write-Wins con timestamp** (`updated_at`): cada escritura remota se compara contra el `updated_at` que ya existe en el servidor (`isSafeToOverwrite`); si el servidor tiene algo más nuevo, la escritura local se descarta en vez de pisarlo a ciegas. La resolución es a nivel de fila completa, no de campo.
- **Realtime**: suscripción a `postgres_changes` sobre `cards` (global) y `user_progress` (filtrado por usuario) para reflejar cambios del otro usuario sin recargar la página. Los cambios remotos que llegan mientras hay una edición local no sincronizada para esa misma tarjeta se descartan (para no pisar trabajo en curso).
- **Progreso por usuario**: separar `cards` de `user_progress` permite que ambos usuarios repasen el mismo mazo con su propio historial de aciertos/errores, sin interferirse.

## 7. Mejoras y optimizaciones (por tema)

### Local storage

| Tema | Estado actual | Mejora propuesta |
|---|---|---|
| Cuota de `localStorage` | Sin control; si el mazo crece mucho podría acercarse al límite del navegador (~5-10MB) | Migrar a IndexedDB si el volumen de tarjetas crece significativamente |
| Integridad | `JSON.parse` envuelto en `try/catch` en todos lados | Está resuelto; mantener el patrón al agregar nuevas claves |
| Multi-dispositivo | La cola de pendientes vive solo en el navegador donde se generó | Si se agregan más dispositivos por usuario, evaluar un mecanismo de sync explícito entre dispositivos (hoy cada navegador es independiente) |

### Remoto / Supabase

| Tema | Estado actual | Mejora propuesta |
|---|---|---|
| Autenticación | Dos botones fijos, sin login real ni RLS granular visible | Migrar a Supabase Auth (aunque sea con magic link) y políticas RLS que limiten cada usuario a su propio `user_progress` |
| Paginación | `select('*')` trae todo el mazo en cada carga | Agregar `range()`/paginación si el mazo supera unos cientos de tarjetas |
| Esquema versionado | Migración manual vía SQL Editor (`docs`/`supabase/migrations` no se aplican solas) | Adoptar Supabase CLI (`supabase migration up`) para versionar y aplicar cambios de esquema de forma reproducible |
| Duplicados de datos | Ya se corrigió un bug que duplicaba usuarios en `users` por mayúsculas/minúsculas | Agregar una restricción `UNIQUE` case-insensitive (`citext` o índice funcional `lower(username)`) para que no vuelva a pasar |

### Sincronización

| Tema | Estado actual | Mejora propuesta |
|---|---|---|
| Resolución de conflictos | LWW a nivel de fila completa (todo o nada) | Merge por campo (ej. mezclar contadores en vez de descartar toda la escritura) para conflictos de progreso, que son frecuentes con revisión concurrente |
| Reintentos | Best-effort sin backoff; se reintenta en los mismos puntos fijos | Backoff exponencial y reintento periódico en segundo plano mientras `pendingCount > 0`, no solo en los eventos `online`/carga |
| Costo de `isSafeToOverwrite` | Un `SELECT` extra por cada `upsert` (2 por guardado: card + progreso) | Si el volumen de escrituras crece, mover la comparación de conflicto a un trigger de Postgres (`updated_at` server-side) en vez de round-trips desde el cliente |
| Realtime en escala | Un canal por usuario, sin límite de reconexión visible | Manejar explícitamente el evento de desconexión del canal Realtime (hoy depende solo del ciclo de vida del `useEffect`) |

### Tolerancia a fallos

| Tema | Estado actual | Mejora propuesta |
|---|---|---|
| Observabilidad | `console.error`/`console.warn` únicamente | Agregar un logging remoto liviano (ej. tabla `sync_errors` o Sentry) para poder diagnosticar fallos sin acceso a la consola del navegador de cada usuario |
| Tests | No hay suite de tests | Agregar tests unitarios para `syncSaveCard`/`syncPendingOperations`/`isSafeToOverwrite` (la lógica más crítica y más fácil de romper sin darse cuenta) |
| Errores de red silenciosos | Los `catch` no distinguen "sin conexión" de "error del servidor" | Diferenciar el tipo de error para decidir si reintentar inmediatamente o esperar reconexión |

### UX / general

| Tema | Estado actual | Mejora propuesta |
|---|---|---|
| Feedback de conflictos | Los conflictos descartados solo se loguean en consola | Mostrar un aviso no intrusivo cuando se descarta una escritura por conflicto, para que el usuario sepa que su cambio no se aplicó |
| Accesibilidad | Sin atributos ARIA, navegación por teclado no verificada | Revisar foco/teclado en el flip de tarjetas y los formularios |
| Responsive | Ya cubierto con media queries para mobile | Sin pendientes relevantes detectados |

## 8. Historial de fixes aplicados (2026-07-01)

- Corregida la atribución de usuario en la cola de pendientes (evitaba mezclar progreso entre Tania y Santiago si se cambiaba de usuario offline).
- Agregado `updated_at` + chequeo de conflicto antes de pisar datos remotos más nuevos.
- Agregada sincronización en tiempo real vía Supabase Realtime.
- Agregado indicador visible de conexión y cambios pendientes (barra fija superior).
- "Borrar caché" ahora sincroniza y avisa antes de destruir datos no confirmados.
- Validación del usuario local al arrancar (usuario inválido → pantalla de inicio).
- Eliminados los `upsert` redundantes a la tabla `users` que generaban filas duplicadas con distinta capitalización; se limpió el duplicado `santiago` (minúscula) ya existente en la base.
- Nombres de usuario mostrados siempre capitalizados (`Tania`, `Santiago`) en la UI, sin depender de cómo estén guardados internamente.
