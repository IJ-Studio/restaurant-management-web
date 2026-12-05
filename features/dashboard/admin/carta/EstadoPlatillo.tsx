import type { ReactNode } from "react";
import { CircleCheck, CircleSlash, TriangleAlert } from "lucide-react";
import type { MenuItem } from "./tipos";

/**
 * Estado de un platillo en la tabla de la carta, en su forma mínima: icono y texto en una línea,
 * sin cápsula ni relleno (el estado nunca va solo con color: DESIGN.md § Estados).
 */
export type EstadoDePlatillo = "disponible" | "agotado" | "sin-existencias";

/** Sin existencias gana al resto: la carta pública lo da por agotado aunque esté marcado disponible. */
export function estadoDePlatillo(p: Pick<MenuItem, "available" | "sinExistencias">): EstadoDePlatillo {
	if (p.sinExistencias) return "sin-existencias";
	return p.available ? "disponible" : "agotado";
}

const ESTADOS: Record<EstadoDePlatillo, { texto: string; icono: ReactNode; clase: string }> = {
	disponible: { texto: "Disponible", icono: <CircleCheck />, clase: "text-exito" },
	agotado: { texto: "Agotado", icono: <CircleSlash />, clase: "text-texto-secundario" },
	"sin-existencias": { texto: "Sin existencias", icono: <TriangleAlert />, clase: "text-aviso" },
};

export function EstadoPlatillo({ platillo }: { platillo: Pick<MenuItem, "available" | "sinExistencias"> }) {
	const e = ESTADOS[estadoDePlatillo(platillo)];
	return (
		<span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-(length:--texto-pequeno) font-medium ${e.clase} [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]`}>
			<span aria-hidden="true">{e.icono}</span>
			{e.texto}
		</span>
	);
}
