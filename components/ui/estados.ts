import { CircleAlert, CircleCheck, CircleSlash, Clock, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { TonoInsignia } from "./Insignia";

/**
 * Catálogo único de estados (DESIGN.md § Estados): un mismo estado se ve igual en todas las
 * pantallas: mismo texto en español, mismo color semántico y mismo icono. Nunca va solo con color.
 */
export type ClaveEstado =
	| "activo" | "inactivo"
	| "disponible" | "agotado" | "sin_existencias"
	| "abierta" | "cerrada"
	| "vigente" | "corregido"
	| "pendiente" | "confirmada" | "completada" | "cancelada" | "no_show"
	| "borrador" | "enviada" | "en_camino" | "recibida"
	| "pagado" | "sin_confirmar"
	| "fuera_de_fechas";

export interface DefinicionEstado {
	texto: string;
	tono: TonoInsignia;
	icono: LucideIcon;
}

export const ESTADOS: Record<ClaveEstado, DefinicionEstado> = {
	activo: { texto: "Activo", tono: "exito", icono: CircleCheck },
	inactivo: { texto: "Inactivo", tono: "neutro", icono: CircleSlash },
	disponible: { texto: "Disponible", tono: "exito", icono: CircleCheck },
	agotado: { texto: "Agotado", tono: "neutro", icono: CircleSlash },
	sin_existencias: { texto: "Sin existencias", tono: "aviso", icono: TriangleAlert },
	abierta: { texto: "Abierta", tono: "exito", icono: CircleCheck },
	cerrada: { texto: "Cerrada", tono: "neutro", icono: CircleSlash },
	vigente: { texto: "Vigente", tono: "exito", icono: CircleCheck },
	corregido: { texto: "Corregido", tono: "neutro", icono: CircleSlash },
	pendiente: { texto: "Pendiente", tono: "aviso", icono: Clock },
	confirmada: { texto: "Confirmada", tono: "exito", icono: CircleCheck },
	completada: { texto: "Completada", tono: "neutro", icono: CircleCheck },
	cancelada: { texto: "Cancelada", tono: "error", icono: CircleAlert },
	no_show: { texto: "No se presentó", tono: "error", icono: CircleAlert },
	borrador: { texto: "Borrador", tono: "neutro", icono: CircleSlash },
	enviada: { texto: "Enviada", tono: "info", icono: Info },
	en_camino: { texto: "En camino", tono: "aviso", icono: Clock },
	recibida: { texto: "Recibida", tono: "exito", icono: CircleCheck },
	pagado: { texto: "Pagado", tono: "exito", icono: CircleCheck },
	sin_confirmar: { texto: "Sin confirmar", tono: "aviso", icono: Clock },
	fuera_de_fechas: { texto: "Fuera de fechas", tono: "aviso", icono: TriangleAlert },
};
