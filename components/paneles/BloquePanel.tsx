import { useId, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Bloque de una pantalla de panel (fase 5): `section` con su `h2` en Fraunces, una descripción
 * breve y acciones al final de la fila (filtros, «Exportar»). Sin insignia «Datos de ejemplo»:
 * desde D-24 no quedan datos de ejemplo en los paneles.
 */
export interface BloquePanelProps {
	titulo: string;
	descripcion?: ReactNode;
	acciones?: ReactNode;
	className?: string;
	/** Se muestra como acordeón, para no apilar secciones largas. */
	plegable?: boolean;
	/** Con `plegable`, si empieza desplegado. */
	abierto?: boolean;
	children: ReactNode;
}

export function BloquePanel({ titulo, descripcion, acciones, className, plegable, abierto, children }: BloquePanelProps) {
	const id = useId();
	if (plegable)
		return (
			<section aria-labelledby={id} className={["min-w-0", className].filter(Boolean).join(" ")}>
				<details open={abierto} className="group border-b border-borde-sutil pb-(--espacio-sm)">
					<summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-(--espacio-sm) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco">
						<h2 id={id} className="m-0 font-titulos text-(length:--texto-titulo-3) font-normal leading-[1.2] text-texto-principal">
							{titulo}
						</h2>
						<ChevronDown aria-hidden="true" className="size-5 shrink-0 text-texto-secundario group-open:rotate-180" />
					</summary>
					<div className="flex flex-col gap-(--espacio-md) pt-(--espacio-sm)">
						{descripcion && <p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">{descripcion}</p>}
						{acciones && <div className="flex flex-wrap justify-end">{acciones}</div>}
						{children}
					</div>
				</details>
			</section>
		);
	return (
		<section aria-labelledby={id} className={["flex min-w-0 flex-col gap-(--espacio-md)", className].filter(Boolean).join(" ")}>
			<div className="flex flex-wrap items-end justify-between gap-(--espacio-sm)">
				<div className="flex min-w-0 flex-col gap-1">
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
						<h2 id={id} className="m-0 font-titulos text-(length:--texto-titulo-3) font-normal leading-[1.2] text-texto-principal">
							{titulo}
						</h2>
					</div>
					{descripcion && <p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">{descripcion}</p>}
				</div>
				{acciones}
			</div>
			{children}
		</section>
	);
}
