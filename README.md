# FIUBA-anki-distribuidos

Aplicación de repaso espaciado (estilo Anki) para la materia Sistemas Distribuidos (FIUBA)

Autores: Santiago Jorda, Tania Friedenberger

## Funcionalidad

- **Estudiar**: repaso espaciado por mazo, con calificación estilo Anki (De nuevo / Difícil / Fácil).
- **Repaso**: repaso libre de un mazo puntual.
- **Mazos**: alta, edición y borrado de mazos.
- **Tarjetas**: alta, edición y borrado de tarjetas (con imágenes en frente/dorso).
- **Progreso**: estadísticas de repaso totales y por mazo, filtrables por usuario.
- **Apuntes**: resúmenes de cada clase, traídos desde el repo de apuntes de la materia.
- **Usuario**: selección de usuario activo.


## Stack

- React 18 + Vite 5 (sin router ni state manager externo).
- Supabase (Postgres + Realtime) como backend, accedido desde el cliente con la `anon key`.
- `localStorage` como caché local y cola de reintento para tolerar cortes de red.

Para el detalle de arquitectura de datos, sincronización y tolerancia a fallos, ver [docs/RESUMEN.md](docs/RESUMEN.md).

## Puesta en marcha

```bash
npm install
```

Crear un archivo `.env.local` en la raíz con las credenciales del proyecto de Supabase:

```
VITE_SUPABASE_URL=<url del proyecto>
VITE_SUPABASE_ANON_KEY=<anon key del proyecto>
```

Si no se configuran estas variables, la app funciona igual pero 100% local (sin sincronización remota).

Las migraciones de esquema están en `supabase/migrations/` y se aplican manualmente desde el SQL Editor de Supabase.

Para un proyecto de Supabase nuevo, ejecutar en este orden:

1. `supabase/migrations/000_base_schema.sql` … `008_restrict_deletes_rls.sql` (en orden numérico).
2. `supabase/seed_flashcards.sql` (Clases 9-20).
3. `supabase/seed_flashcards_extra.sql` (Clases 1-7, Clase 21 y preguntas de integradores, marcadas como examen).

Las tarjetas provienen de [TaniaFrieden/Distribuidos-1C2026/flashcards](https://github.com/TaniaFrieden/Distribuidos-1C2026/tree/main/flashcards).

Las variables `VITE_SUPABASE_*` se embeben al compilar: tienen que estar definidas al correr `npm run build` (o en las variables de entorno del build de Cloudflare), no solo en el runtime.

## Scripts

```bash
npm run dev       # servidor de desarrollo
npm run build     # build de producción
npm run preview   # sirve el build de producción localmente
```
