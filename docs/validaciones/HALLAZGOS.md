# Hallazgos · web (28-nov-2026)

Lista completa de G-xx del API en `docs/validaciones/HALLAZGOS.md` del API. Aquí, lo de la web.

| Id | Hallazgo | Estado | Prueba | Commit |
|---|---|---|---|---|
| G-07 | `app/api/auth/login/route.ts` imprimía `errorData` (el cuerpo de error del API) en cada intento fallido; `register/route.ts` el objeto de error entero | Confirmado y arreglado: `registrarError` con mensaje fijo y solo el estatus de un 5xx | `tests/unidad/registros.spec.ts` (rojo en `developer`) | `fd1b4c3` |
| G-07 | Los 9 `console.*`: `me`, `logout`, `JWT_SECRET` faltante, `IdleLogout`, `Imagen` | Arreglados: todo por `registrarError`; `Imagen` deja su aviso solo de desarrollo y sin la URL | ídem | `fd1b4c3` |
| G-02 (web) | El diálogo del admin ofrecía los 5 estados a cualquier reserva (también a las cerradas) | Arreglado: solo los cambios que acepta el API; las cerradas muestran «Cerrada» | `tests/unidad/reservas-estados.spec.ts` | `6381ec2` |
| W-01 | Un fallo al cambiar el estado decía «Vuelve a intentarlo en un momento» aunque el API diera el motivo (ya cerrada, motivo inválido, sesión caducada) | Arreglado: `updateReservation` lanza `APIError` y se muestra `mensajeDeError` | `mensaje-error.spec.ts` | `6381ec2` |
| W-02 | `IdleLogout` no se montaba en ningún lado y llamaba a `/api/logout`, que no existe | Borrado; sin cierre por inactividad (DT-17) | — | `fd1b4c3` |
| W-03 | Teléfono `0000000000` y `1…` pasaban el formulario | Arreglado (igual que el API) | `validacion.spec.ts` | `7638ea7` |
| W-04 | Correo de reserva de 151–254 pasaba el formulario y el API lo rechaza (columna de 150) | Arreglado | X-04 | `7638ea7` |
| W-05 | El 429 decía «Espera un minuto» sin leer `Retry-After`, y el proxy de login no reenviaba la cabecera | Arreglado: «Espera N segundos»; la cuenta atrás visual queda en DT-15 | `mensaje-error.spec.ts` | `17b9acd`, `fd1b4c3` |
| W-06 | Admin y sala mostraban «sin mesa» en todas las reservas: el API no mandaba `mesaNumero` | Arreglado en el API (`b41608b`); la web no cambia | X-08 | API |
| — | Formulario público de reservar | Ya cumplía: bloqueo de doble envío, campo trampa, errores junto al campo, anuncio accesible y el motivo real del API | e2e `reservar` | — |
| — | XSS almacenado | No se reproduce: no hay `dangerouslySetInnerHTML` ni `innerHTML`; React escapa | — | — |
| — | `error.tsx`, `not-found.tsx`, `global-error.tsx` | Existen por grupo de rutas, sin pila ni detalles (`error-global.spec.tsx`) | — | — |
