"use client";

import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import type { SidebarSection } from "@/config/navigation/tipos";
import { Boton } from "@/components/ui/Boton";
import { PanelLateral } from "@/components/ui/Dialogo";
import { NavegacionPanel } from "./NavegacionPanel";

/**
 * Navegación de los paneles por debajo de 1024 px: el botón de la barra superior abre, por la
 * izquierda, la misma lista de la barra lateral en un `PanelLateral` (como el de «Reservar mesa» de la
 * landing). Radix pone la trampa de foco, cierra con Esc y devuelve el foco al botón.
 *
 * - Elegir una entrada cierra el panel (`alNavegar`).
 * - Si la ventana pasa a 1024 px o más mientras está abierto, se cierra: ahí ya hay barra lateral.
 * - El botón es `lg:hidden`: desde 1024 px no existe a la vista ni para los lectores.
 */
export interface MenuNavegacionPanelProps {
	secciones: SidebarSection[];
	/** Nombre de la navegación («Navegación del panel de administración»). */
	etiqueta: string;
	/** «Administración»…: se lee en la cabecera del panel aunque la barra superior lo trunque con texto grande. */
	nombrePanel?: string;
	/** Ruta con consulta que se toma como actual (catálogo y pruebas); por defecto, la del navegador. */
	rutaActual?: string;
	/** Claves fijadas y cómo fijar o desfijar (la misma lista que la barra lateral). */
	fijados?: string[];
	alAlternarFijado?: (clave: string) => void;
}

const ESCRITORIO = "(min-width: 1024px)";

export function MenuNavegacionPanel({ secciones, etiqueta, nombrePanel, rutaActual, fijados, alAlternarFijado }: MenuNavegacionPanelProps) {
	const [abierto, setAbierto] = useState(false);

	useEffect(() => {
		const consulta = window.matchMedia(ESCRITORIO);
		const alCambiar = (e: MediaQueryListEvent) => {
			if (e.matches) setAbierto(false);
		};
		consulta.addEventListener("change", alCambiar);
		return () => consulta.removeEventListener("change", alCambiar);
	}, []);

	return (
		<PanelLateral
			lado="inicio"
			titulo="Menú"
			descripcion={nombrePanel}
			abierto={abierto}
			alCambiarAbierto={setAbierto}
			disparador={
				<Boton variante="fantasma" soloIcono icono={<Menu />} className="-ms-3 lg:hidden" data-prueba="abrir-navegacion-panel">
					Abrir la navegación
				</Boton>
			}
		>
			<NavegacionPanel secciones={secciones} etiqueta={etiqueta} rutaActual={rutaActual} fijados={fijados} alAlternarFijado={alAlternarFijado} alNavegar={() => setAbierto(false)} />
		</PanelLateral>
	);
}
