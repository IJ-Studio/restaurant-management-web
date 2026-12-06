import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EncabezadoPagina } from "./EncabezadoPagina";

/**
 * Plantilla única de panel (PLAN-AMPLIACION D-28): el mismo orden en todas las pantallas de
 * administración y operación, para que el personal sepa dónde mirar.
 *
 * 1. Migas (solo en las pantallas que cuelgan de otra).
 * 2. Encabezado: título (`h1`), una frase si aporta algo y las acciones (la primaria al final).
 * 3. Indicadores: como mucho cuatro, el primero protagonista (`REJILLA_INDICADORES`).
 * 4. Contenido: bloques (`BloquePanel`) con sus estados de carga, vacío y error, o pestañas.
 *
 * Sin antetítulos sobre el `h1`: la navegación y las migas ya dicen dónde se está.
 */
export interface PlantillaPanelProps {
	titulo: ReactNode;
	descripcion?: ReactNode;
	acciones?: ReactNode;
	migas?: ReactNode;
	/** Filtros de la pantalla: van en una barra fija bajo el título, con las acciones de la página a su derecha. */
	barra?: ReactNode;
	indicadores?: ReactNode;
	/** Avisos de la pantalla (alertas accionables), entre los indicadores y el contenido. */
	avisos?: ReactNode;
	className?: string;
	children: ReactNode;
}

export function PlantillaPanel({ titulo, descripcion, acciones, migas, barra, indicadores, avisos, className, children }: PlantillaPanelProps) {
	return (
		<div className={cn("mx-auto flex w-full max-w-(--ancho-amplio) flex-col gap-(--espacio-xl) px-(--margen-pagina) py-(--espacio-xl) lg:py-(--espacio-2xl)", className)}>
			{/* Migas fijas bajo la barra superior del panel al bajar (Prioridad 4.2). */}
			{migas && <div className="sticky top-(--alto-cabecera) z-30 -my-2 bg-fondo py-2">{migas}</div>}
			<EncabezadoPagina titulo={titulo} descripcion={descripcion} acciones={barra ? undefined : acciones} />
			{barra && (
				<div className="sticky top-(--alto-cabecera) z-30 -mx-(--margen-pagina) -mt-(--espacio-md) flex flex-wrap items-end justify-between gap-x-(--espacio-md) gap-y-2 border-b border-borde-sutil bg-fondo px-(--margen-pagina) py-2">
					<div className="flex min-w-0 flex-wrap items-end gap-3">{barra}</div>
					{acciones && <div className="flex flex-wrap items-center gap-3">{acciones}</div>}
				</div>
			)}
			{indicadores}
			{avisos}
			{children}
		</div>
	);
}
