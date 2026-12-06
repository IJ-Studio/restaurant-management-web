"use client";

import { cn } from "@/lib/utils";

/**
 * Interruptor visible (p. ej., «Solo activos»): un botón con `role="switch"`, de 44 px de alto, con
 * su texto al lado. Sin animaciones: el cambio es inmediato.
 */
export interface InterruptorProps {
	etiqueta: string;
	activo: boolean;
	alCambiar: (activo: boolean) => void;
	className?: string;
}

export function Interruptor({ etiqueta, activo, alCambiar, className }: InterruptorProps) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={activo}
			onClick={() => alCambiar(!activo)}
			className={cn(
				"inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-control font-texto text-(length:--texto-pequeno) font-medium text-texto-principal",
				"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco",
				className,
			)}
		>
			<span aria-hidden="true" className={cn("relative inline-block h-5 w-9 shrink-0 rounded-pastilla border", activo ? "border-acento bg-acento" : "border-borde-control bg-transparent")}>
				<span className={cn("absolute top-0.5 size-3.5 rounded-pastilla", activo ? "start-[1.125rem] bg-texto-sobre-acento" : "start-0.5 bg-texto-secundario")} />
			</span>
			{etiqueta}
		</button>
	);
}
