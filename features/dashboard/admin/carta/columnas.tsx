import { Imagen } from "@/components/ui/Imagen";
import type { ColumnaTabla } from "@/components/ui/Tabla";
import { formatearImporte } from "@/lib/formato/precio";
import { ETIQUETAS } from "./DialogoPlatillo";
import { EstadoPlatillo } from "./EstadoPlatillo";
import type { MenuItem } from "./tipos";

/**
 * Columnas de la tabla de la carta: platillo, precio, etiquetas y estado. Sin «Preparación»: el
 * tiempo se sigue editando en el diálogo del platillo, pero no ocupa un sitio en la tabla.
 */
const importe = (n: number) => formatearImporte(n) ?? "—";

export function columnasCarta(alCambiarEstado?: (p: MenuItem) => void | Promise<unknown>): ColumnaTabla<MenuItem>[] {
	return [
		{
			clave: "platillo",
			titulo: "Platillo",
			principal: true,
			celda: (p) => (
				<span className="flex items-center gap-3">
					<span className="relative aspect-square w-12 shrink-0 overflow-hidden rounded-control border border-borde-sutil bg-superficie-cafe">
						<Imagen src={p.imageUrl || null} decorativa fill sizes="3rem" className="object-cover" />
					</span>
					<span className="flex min-w-0 flex-col gap-0.5">
						<span>{p.name}</span>
						{p.description && <span className="text-(length:--texto-pequeno) font-normal text-texto-secundario">{p.description}</span>}
					</span>
				</span>
			),
		},
		{ clave: "precio", titulo: "Precio", numerica: true, celda: (p) => importe(p.price) },
		{ clave: "etiquetas", titulo: "Etiquetas", celda: (p) => (p.tags?.length ? p.tags.map((t) => ETIQUETAS[t] ?? t).join(", ") : "—") },
		{ clave: "estado", titulo: "Estado", celda: (p) => <EstadoPlatillo platillo={p} alCambiar={alCambiarEstado ? () => alCambiarEstado(p) : undefined} /> },
	];
}

/** Las mismas columnas con el estado solo de lectura. */
export const COLUMNAS_CARTA = columnasCarta();
