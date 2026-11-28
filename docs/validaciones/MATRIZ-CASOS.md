# Matriz de casos · web (28-nov-2026)

La matriz del servidor está en `docs/validaciones/MATRIZ-CASOS.md` del API (115 casos con la base). Aquí, lo que hace cada pantalla de la web ante esos casos.

| Superficie | Caso | Esperado | Antes | Después |
|---|---|---|---|---|
| Reservar (pública) | Nombre, teléfono, correo inválidos | Error junto al campo, sin enviar | sí (salvo `0000000000` y correo > 150) | sí |
| Reservar | Día cerrado, hora pasada o llena | No se ofrece (`/reservations/horas`) con su motivo | sí | sí |
| Reservar | Mesa ocupada al confirmar (409) | Mensaje del API con alternativa, conserva lo escrito | sí | sí |
| Reservar | Doble clic | Un solo envío (`useEnvioFormulario`) | sí | sí |
| Reservar / login | 429 | Cuánto esperar | «un minuto» fijo | «Espera N segundos» (`Retry-After`) |
| Reservar | Red caída / 5xx | Genérico + reintentar, sin pila | sí | sí |
| Admin · reservas | Cambiar una reserva cerrada | Sin acción posible | ofrecía 5 estados | «Cerrada» |
| Admin · reservas | pendiente → completada, «no llegó» antes de la hora | No se ofrece | se ofrecía | no se ofrece |
| Admin · reservas | Cancelar sin motivo / espacios / 301 | Error junto al campo (máx. 300) | sí | sí |
| Admin · reservas | El API rechaza (409, 400, 401) | El motivo real | «Vuelve a intentarlo» | motivo real |
| Admin y sala | Número de mesa | `Mesa A03` | «sin mesa» siempre | número (API `mesaNumero`) |
| Sala (mesero) | Privacidad | Solo hora, nombre, personas, mesa y estado | sí | sí |

## Cifras de las suites

| Suite | `developer` (`bdb81bd`) | Rama |
|---|---|---|
| `pnpm lint` | 0 errores, 4 avisos | 0 errores, 3 avisos |
| `pnpm typecheck` | 0 | 0 |
| `pnpm test:unidad` | 75/75 | 83/83 |
| `pnpm test:e2e --project=chromium` | 25 fallos de la línea base (DT-02) | los mismos 25 + 1 intermitente con 6 workers (`almacenamiento.spec.ts:59`, service worker): pasa 3/3 aislada, no toca nada de este cambio (DT-18) |
| `pnpm test:cruzadas` (nuevo, API local) | — | 4/4 |
