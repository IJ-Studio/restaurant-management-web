# Pruebas cruzadas web ↔ móvil ↔ API (28-nov-2026)

Sin teléfono: la móvil se prueba con su `HttpClient`, repositorios, casos de uso y mappers reales en Jest; la web, con sus esquemas (`lib/validacion`), sus transiciones (`lib/reservas/estados`) y los mismos cuerpos que mandan sus pantallas. Todo contra el API local y su base de pruebas; las dos suites se niegan a correr si la URL no es `localhost`. Pasos: `scripts/cruzadas/LEEME.md`.

| Id | Qué | Dónde | Resultado |
|---|---|---|---|
| X-01 | Reserva creada como la web pública → la app la parsea sin excepción (acentos, peticiones nulas, canal, fecha de Postgres con zona) | móvil `cruzadas.integration.test.ts` + `reservationMapper.test.ts` | Pasa |
| X-02 | Estatus cambiado desde la app → el listado de la web lo trae; transición inválida → 409 legible en las dos; lo que ofrece el admin web lo acepta el API | móvil X-02, web `tests/cruzadas` X-02 | Pasa |
| X-03 | Pedido del mesero → el total que muestran caja (web) y la app es la suma de las partidas con precio de carta; nadie recalcula IVA (no hay desglose en ningún cliente) | web X-03 | Pasa |
| X-04 | La misma lista de entradas (`scripts/cruzadas/entradas-reserva.json`) por los dos formularios y por el API | ambas + `tabla.mjs` | 19/19 coherentes (tabla abajo) |
| X-05 | El cuerpo real de cada cliente no trae campos que el pipe estricto rechace; fecha con y sin zona | móvil X-05; web X-04 (cuerpo de `ReservationSidebar`) | Pasa |
| X-06 | Misma mesa y hora desde web y app a la vez → una gana, la otra recibe 409 «Elige otra mesa u otra hora.» | móvil X-06 | Pasa |
| X-07 | Cerrar sesión en un cliente no cierra el del otro (sesión por dispositivo, DM-14); el token cerrado da 401 | móvil X-07 | Comportamiento documentado |
| X-08 | Contrato del listado: cada fila trae lo que leen `ReservasAdmin`, `ReservasSala` y `ReservationDto` | web X-08, móvil X-08, API | **Encontró un hueco**: faltaba `mesaNumero` (la web decía «sin mesa» siempre). Arreglado en el API |

## X-04 · misma entrada por las dos rutas

La web reserva 8 días adelante y la móvil 9 (si no, el mismo teléfono a la misma hora sería un doble envío). «Coherente» = el API responde igual por las dos rutas y ningún formulario deja pasar lo que el API rechaza.

| Entrada | Web (formulario) | Móvil (formulario) | API vía web | API vía móvil | ¿Coherente? |
|---|---|---|---|---|---|
| válida (control) | deja pasar | deja pasar | 201 | 201 | sí |
| nombre de 1 letra | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | sí |
| nombre con números | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | sí |
| nombre <script> | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | sí |
| nombre de 121 | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | bloquea: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | 400: Escribe el nombre de quien reserva: solo letras, espacios, guion o apóstrofo (2 a 120). | sí |
| nombre O'Brien | deja pasar | deja pasar | 201 | 201 | sí |
| teléfono de 9 dígitos | bloquea: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | bloquea: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | 400: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | 400: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | sí |
| teléfono 0000000000 | bloquea: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | bloquea: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | 400: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | 400: Escribe un teléfono válido: 10 dígitos en México o de 6 a 12 con otra lada. | sí |
| teléfono con guiones | deja pasar | deja pasar | 201 | 201 | sí |
| correo sin @ | bloquea: Ingresa un correo electrónico válido. | bloquea: Escribe un correo válido. | 400: Ingresa un correo electrónico válido. | 400: Ingresa un correo electrónico válido. | sí |
| correo a@b | bloquea: Ingresa un correo electrónico válido. | bloquea: Escribe un correo válido. | 400: Ingresa un correo electrónico válido. | 400: Ingresa un correo electrónico válido. | sí |
| correo con 136 antes de la @ | bloquea: Ingresa un correo electrónico válido. | bloquea: Escribe un correo válido. | 400: Ingresa un correo electrónico válido. | 400: Ingresa un correo electrónico válido. | sí |
| correo de 151 | bloquea: Ingresa un correo electrónico válido. | bloquea: Escribe un correo válido. | 400: Ingresa un correo electrónico válido. | 400: Ingresa un correo electrónico válido. | sí |
| 0 comensales | bloquea: El número de personas debe ser de 1 a 50. | bloquea: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | sí |
| 51 comensales | bloquea: El número de personas debe ser de 1 a 50. | bloquea: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | sí |
| 1.5 comensales | bloquea: El número de personas debe ser de 1 a 50. | bloquea: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | 400: El número de personas debe ser de 1 a 50. | sí |
| fecha pasada | bloquea: no se ofrece esa hora (Ya pasó) | bloquea: La fecha ya pasó. | 400: La fecha ya pasó. | 400: La fecha ya pasó. | sí |
| fuera de horario (03:00) | bloquea: no se ofrece esa hora (fuera de horario) | bloquea: Reservaciones de 08:00 a 22:00, al menos 30 minutos antes del cierre. | 400: Reservaciones de 08:00 a 22:00, al menos 30 minutos antes del cierre. | 400: Reservaciones de 08:00 a 22:00, al menos 30 minutos antes del cierre. | sí |
| correo con una letra antes de la @ | bloquea: Ingresa un correo electrónico válido. | deja pasar | 201 | 201 | sí |

Notas: la web es más estricta que el API con «a@ejemplo.mx» (exige 2 caracteres antes de la @; permitido por la regla de alineación, anotado en `DEUDA-TECNICA.md` DT-16). «Fuera de horario» y «fecha pasada» en la web no se escriben: el día o la hora simplemente no se ofrecen (`GET /reservations/horas`).

## No verificado en dispositivo

Gestos, teclado nativo, permisos de Android, rendimiento en el teléfono, notificaciones push reales, Stripe en la app con tarjeta real, y Safari (DT-03).
