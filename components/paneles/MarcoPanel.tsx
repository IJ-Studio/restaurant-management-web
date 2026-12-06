"use client";

import { useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { ROLES } from "@/config/roles.config";
import { navegacionDeRol } from "@/config/navigation/por-rol";
import type { RolSesion } from "@/lib/sesion/dal";
import { useCerrarSesion } from "@/lib/sesion/cerrar-sesion";
import { Logo } from "@/components/marca/Logo";
import { Boton } from "@/components/ui/Boton";
import { cn } from "@/lib/utils";
import { BarraSuperiorPanel } from "./BarraSuperiorPanel";
import { BuscarPantalla } from "./BuscarPantalla";
import { useFijados } from "@/lib/navegacion/fijados";
import { MenuNavegacionPanel } from "./MenuNavegacionPanel";
import { NavegacionPanel } from "./NavegacionPanel";

/**
 * Marco de los paneles (PLAN 5.1, DESIGN.md § Paneles):
 * - «Saltar al contenido»;
 * - desde 1024 px, la barra lateral de 16rem (o de 4.5rem, solo iconos, si la persona la contrae con su
 *   botón, que siempre queda en la barra; el cambio es inmediato y dura mientras navega por el panel),
 *   fija a la altura de la ventana y con su propio scroll;
 * - por debajo de 1024 px, sin barra lateral: la misma navegación se abre en un panel lateral desde
 *   el botón de la barra superior (nada plegado dentro de ella);
 * - la barra superior, con la cuenta y el cierre de sesión único (2.14);
 * - el contenido en el único `<main>`, que ocupa todo el ancho restante, sin márgenes calculados
 *   en JavaScript.
 *
 * La navegación sale del rol de la sesión (`navegacionDeRol`). Solo el admin la tiene: caja,
 * cocina y sala son una sola pantalla cada una (NP-37). Así un mesero nunca ve las entradas de admin.
 */
const PANELES: Record<Exclude<RolSesion, "cliente">, { nombre: string; rol: string; navegacion: boolean }> = {
	admin: { nombre: "Administración", rol: "Administración", navegacion: true },
	cajero: { nombre: "Caja", rol: "Caja", navegacion: false },
	cocina: { nombre: "Cocina", rol: "Cocina", navegacion: false },
	mesero: { nombre: "Sala", rol: "Servicio de sala", navegacion: false },
};

const ID_ROL: Record<Exclude<RolSesion, "cliente">, number> = {
	admin: ROLES.ADMIN,
	cajero: ROLES.CAJERO,
	cocina: ROLES.COCINA,
	mesero: ROLES.MESERO,
};

export interface MarcoPanelProps {
	rol: RolSesion;
	nombre: string;
	apellidos: string;
	children: ReactNode;
}

export function MarcoPanel({ rol, nombre, apellidos, children }: MarcoPanelProps) {
	const cerrarSesion = useCerrarSesion();
	const fijados = useFijados();
	const [contraida, setContraida] = useState(false);
	const panel = rol === "cliente" ? null : PANELES[rol];
	const secciones = panel?.navegacion && rol !== "cliente" ? navegacionDeRol(ID_ROL[rol]) : [];
	const nombreCompleto = [nombre, apellidos].filter(Boolean).join(" ") || "tu cuenta";
	const etiqueta = `Navegación del panel de ${(panel?.nombre ?? "cuenta").toLowerCase()}`;

	return (
		<div className="marco-panel">
			<a href="#contenido-panel" className="saltar-contenido">
				Saltar al contenido
			</a>
			{secciones.length > 0 && (
				<aside
					aria-label="Barra lateral"
					className="marco-panel-lateral hidden border-e border-borde-sutil bg-superficie lg:flex"
					data-prueba="barra-lateral-panel"
					data-contraida={contraida ? "true" : "false"}
				>
					<div className={cn("flex h-(--alto-cabecera) shrink-0 items-center border-b border-borde-sutil text-texto-principal", contraida ? "justify-center px-3" : "justify-between gap-2 px-4")}>
						{!contraida && <Logo className="h-10 min-w-0 w-auto" />}
						<Boton
							variante="secundario"
							tamano="compacto"
							soloIcono
							icono={contraida ? <PanelLeftOpen /> : <PanelLeftClose />}
							onClick={() => setContraida((c) => !c)}
							title={contraida ? "Expandir barra lateral" : "Contraer barra lateral"}
							className="transition-none"
							data-prueba="alternar-barra-lateral"
						>
							{contraida ? "Expandir barra lateral" : "Contraer barra lateral"}
						</Boton>
					</div>
					<div className={cn("shrink-0", contraida ? "flex justify-center px-3 pt-3" : "px-4 pt-4")}>
						<BuscarPantalla secciones={secciones} soloIcono={contraida} />
					</div>
					<NavegacionPanel secciones={secciones} etiqueta={etiqueta} soloIconos={contraida} fijados={fijados.claves} alAlternarFijado={fijados.alternar} className={cn("min-h-0 flex-1 overflow-y-auto", contraida ? "p-3" : "p-4")} />
				</aside>
			)}
			<div className="flex min-w-0 flex-1 flex-col">
				<div className="sticky top-0 z-40">
					<BarraSuperiorPanel
						nombrePanel={panel?.nombre ?? "Tu cuenta"}
						usuario={{ nombre: nombreCompleto, rol: panel?.rol ?? "" }}
						menu={secciones.length > 0 ? <MenuNavegacionPanel secciones={secciones} etiqueta={etiqueta} nombrePanel={panel?.nombre} fijados={fijados.claves} alAlternarFijado={fijados.alternar} /> : undefined}
						alCerrarSesion={cerrarSesion}
					/>
				</div>
				<main id="contenido-panel" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
					{children}
				</main>
			</div>
		</div>
	);
}
