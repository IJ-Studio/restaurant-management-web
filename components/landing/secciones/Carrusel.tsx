"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { cn } from "@/lib/utils";

/**
 * Lista horizontal de tarjetas (platillos de la landing). Las flechas salen solo cuando las tarjetas
 * no caben en el ancho disponible: en pantallas chicas (1 o 2 por vista) casi siempre, y en
 * escritorio (4 por vista) únicamente con 5 o más; con 4 o menos se ven todas completas y no hay
 * flechas. Cada `<li>` trae su ancho exacto (`basis-…`) y `min-w-0` para que un rótulo largo no lo
 * ensanche y empuje a la última tarjeta fuera de la vista. También se desliza con el dedo.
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
		// Se mide al cambiar el tamaño del contenedor y también el de cada tarjeta (fuentes o fotos que
		// cargan después), para que las flechas no se queden con una medida vieja.
		const ro = new ResizeObserver(medir);
		ro.observe(ul);
		for (const hijo of Array.from(ul.children)) ro.observe(hijo);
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

	// Van a la altura de la foto (no tapan el título). Se centran con margen negativo (la mitad de min-h-11) y no
	// con `translate`: el botón al pulsar aplica `translate-y-px` y lo pisaba, la flecha saltaba ~23 px bajo el
	// cursor y el clic se perdía. Fondo opaco siempre: deshabilitado atenúa con `opacity` (círculo transparente);
	// aquí se anula y ese estado se marca solo con el color del borde y del icono.
	const flecha =
		"absolute top-[33%] z-10 -mt-[1.375rem] rounded-full bg-superficie-elevada! shadow-[0_2px_6px_rgb(0_0_0/0.3)] aria-disabled:opacity-100 aria-disabled:border-borde-sutil aria-disabled:text-texto-tenue";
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
