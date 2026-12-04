/**
 * Fecha corta para la parte pública: «30 de noviembre». Una fecha sin hora («2026-11-30») se lee
 * como ese día, sin desplazarla por la zona horaria; un momento con hora, en el día de quien lo ve
 * (a las 18:00 de México ya es el día siguiente en UTC). `null` si no es una fecha válida.
 */
const formatoDia = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "UTC" });
const formatoMomento = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long" });

export function formatearDia(valor: string | null | undefined): string | null {
	if (!valor) return null;
	const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(valor);
	const fecha = new Date(soloDia ? `${valor}T12:00:00Z` : valor);
	return Number.isNaN(fecha.getTime()) ? null : (soloDia ? formatoDia : formatoMomento).format(fecha);
}
