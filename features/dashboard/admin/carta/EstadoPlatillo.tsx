"use client";

import { EstadoInsignia, EstadoSelector } from "@/components/ui/EstadoSelector";
import type { ClaveEstado } from "@/components/ui/estados";
import type { MenuItem } from "./tipos";

/**
 * Estado de un platillo en la tabla de la carta, con el diseño único de estados. Con `alCambiar`
 * es un desplegable (Disponible / Agotado) que pide confirmar; «Sin existencias» lo calcula el
 * inventario, así que ese no se cambia a mano.
 */
export type EstadoDePlatillo = "disponible" | "agotado" | "sin-existencias";

/** Sin existencias gana al resto: la carta pública lo da por agotado aunque esté marcado disponible. */
export function estadoDePlatillo(p: Pick<MenuItem, "available" | "sinExistencias">): EstadoDePlatillo {
	if (p.sinExistencias) return "sin-existencias";
	return p.available ? "disponible" : "agotado";
}

const CLAVE: Record<EstadoDePlatillo, ClaveEstado> = { disponible: "disponible", agotado: "agotado", "sin-existencias": "sin_existencias" };

export function EstadoPlatillo({
	platillo,
	alCambiar,
}: {
	platillo: Pick<MenuItem, "available" | "sinExistencias"> & Partial<Pick<MenuItem, "name">>;
	alCambiar?: () => void | Promise<unknown>;
}) {
	const estado = estadoDePlatillo(platillo);
	if (!alCambiar || estado === "sin-existencias") return <EstadoInsignia estado={CLAVE[estado]} />;
	return (
		<EstadoSelector
			valor={CLAVE[estado]}
			opciones={["disponible", "agotado"]}
			objeto={platillo.name ? `«${platillo.name}»` : "el platillo"}
			aviso={(s) => (s === "agotado" ? "Dejará de poder pedirse hasta que lo vuelvas a ofrecer." : "Volverá a poder pedirse.")}
			alCambiar={alCambiar}
		/>
	);
}
