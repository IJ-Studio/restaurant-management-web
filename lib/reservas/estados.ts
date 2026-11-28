/**
 * Cambios de estatus de una reserva: los mismos que acepta el API (`TRANSICIONES` de
 * reservations.service.ts). Cancelada, completada y no_show son finales; «no llegó» solo cuando
 * ya pasó la hora. La UI solo ofrece lo que el servidor va a aceptar.
 */
export const TRANSICIONES_RESERVA: Readonly<Record<string, readonly string[]>> = {
	pendiente: ["confirmada", "cancelada", "no_show"],
	confirmada: ["completada", "no_show", "cancelada"],
};

export const esReservaFinal = (estatus: string) => !(estatus in TRANSICIONES_RESERVA);

/** Estados a los que puede pasar ahora (sin el actual). */
export function estadosSiguientes(estatus: string, fechaHora: string, ahora = new Date()): string[] {
	const llego = Date.parse(fechaHora) <= ahora.getTime();
	return (TRANSICIONES_RESERVA[estatus] ?? []).filter((e) => e !== "no_show" || llego);
}
