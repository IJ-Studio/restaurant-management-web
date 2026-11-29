"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { cn } from "@/lib/utils";

/**
 * Lista horizontal de tarjetas (platillos de la landing). Si caben todas, se ve como una rejilla y
 * no hay flechas; si no caben, aparecen las flechas para recorrerla (y se puede deslizar con el
 * dedo). Cada `<li>` trae su ancho (`basis-…`) según cuántos caben por pantalla.
 */
export function Carrusel({ etiqueta, children, dataPrueba }: { etiqueta: string; children: ReactNode; dataPrueba?: string }) {
	const lista = useRef<HTMLUListElement>(null);
	const [estado, setEstado] = useState({ desborda: false, alInicio: true, alFinal: true });

	useEffect(() => {
		const ul = lista.current;
		if (!ul) return;
		const medir = () =>
			setEstado({
				desborda: ul.scrollWidth > ul.clientWidth + 1,
				alInicio: ul.scrollLeft <= 1,
				alFinal: ul.scrollLeft + ul.clientWidth >= ul.scrollWidth - 1,
			});
		medir();
		const ro = new ResizeObserver(medir);
		ro.observe(ul);
		ul.addEventListener("scroll", medir, { passive: true });
		return () => {
			ro.disconnect();
			ul.removeEventListener("scroll", medir);
		};
	}, []);

	const mover = (sentido: 1 | -1) => {
		const ul = lista.current;
		if (!ul) return;
		const reducido = document.documentElement.dataset.movimiento === "reducido" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		ul.scrollBy({ left: sentido * ul.clientWidth, behavior: reducido ? "auto" : "smooth" });
	};

	const flecha = "absolute top-1/2 z-10 -translate-y-1/2 rounded-full bg-superficie-elevada shadow-flotante aria-disabled:opacity-40";
	return (
		<div className="relative">
			<ul
				ref={lista}
				aria-label={etiqueta}
				data-prueba={dataPrueba}
				className="m-0 flex list-none snap-x snap-mandatory gap-(--espacio-lg) overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			>
				{children}
			</ul>
			{estado.desborda && (
				<>
					<Boton variante="secundario" soloIcono icono={<ChevronLeft />} deshabilitado={estado.alInicio} onClick={() => mover(-1)} className={cn(flecha, "left-2")}>
						{`Anteriores de ${etiqueta}`}
					</Boton>
					<Boton variante="secundario" soloIcono icono={<ChevronRight />} deshabilitado={estado.alFinal} onClick={() => mover(1)} className={cn(flecha, "right-2")}>
						{`Siguientes de ${etiqueta}`}
					</Boton>
				</>
			)}
		</div>
	);
}
