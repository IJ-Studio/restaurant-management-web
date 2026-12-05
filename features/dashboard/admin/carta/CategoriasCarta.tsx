import type { ReactNode } from "react";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { cn } from "@/lib/utils";

/**
 * Categorías de la carta en vertical (PLAN 5.9), con el acceso a sus fotos encima de la lista.
 *
 * - Desde 1024 px: columna a la izquierda del contenido, fija bajo la cabecera del panel y con su
 *   propio scroll; un botón la oculta y deja todo el ancho a las tablas.
 * - Por debajo: la misma lista en un desplegable cerrado, para no empujar el contenido.
 * El botón de fotos (`fotos`) se queda siempre a la vista: ocultar la lista no lo esconde.
 * Cada categoría salta a su bloque (`#categoria-{id}`); sin animaciones.
 */
export interface CategoriaIndice {
	id: string;
	nombre: string;
	total: number;
}

export interface CategoriasCartaProps {
	categorias: CategoriaIndice[];
	/** El botón «Fotos de categorías»; se pinta encima de la lista. */
	fotos: ReactNode;
	ocultas: boolean;
	alAlternar: () => void;
}

const entero = new Intl.NumberFormat("es-MX");
const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foco";

function Lista({ categorias }: { categorias: CategoriaIndice[] }) {
	return (
		<nav aria-label="Categorías de la carta">
			<ul className="m-0 flex list-none flex-col gap-0.5 p-0">
				{categorias.map((c) => (
					<li key={c.id}>
						<a
							href={`#categoria-${c.id}`}
							className={cn(
								"flex min-h-11 items-center justify-between gap-2 rounded-control px-3 text-(length:--texto-pequeno) text-texto-secundario no-underline",
								"al-pasar:bg-superficie-cafe al-pasar:text-texto-principal",
								FOCO,
							)}
						>
							<span className="min-w-0 [overflow-wrap:anywhere]">{c.nombre}</span>
							<span className="shrink-0 text-texto-tenue numeros-tabulares">{entero.format(c.total)}</span>
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}

export function CategoriasCarta({ categorias, fotos, ocultas, alAlternar }: CategoriasCartaProps) {
	return (
		<div
			data-prueba="categorias-carta"
			data-ocultas={ocultas ? "true" : "false"}
			className={cn(
				ocultas
					? "flex flex-wrap items-center gap-2"
					: "flex flex-col gap-2 lg:sticky lg:top-[calc(var(--alto-cabecera)+var(--espacio-md))] lg:max-h-[calc(100dvh-var(--alto-cabecera)-var(--espacio-xl))] lg:w-52 lg:shrink-0 lg:overflow-y-auto",
			)}
		>
			{/* Desde 1024 px: el botón que oculta o muestra la lista. */}
			<div className={cn("hidden items-center gap-2 lg:flex", !ocultas && "justify-between")}>
				{!ocultas && <p className="m-0 font-texto text-(length:--texto-etiqueta) font-semibold uppercase leading-[1.2] tracking-[0.16em] text-texto-tenue">Categorías</p>}
				<Boton
					variante="secundario"
					tamano="compacto"
					soloIcono
					icono={ocultas ? <PanelLeftOpen /> : <PanelLeftClose />}
					onClick={alAlternar}
					title={ocultas ? "Mostrar categorías" : "Ocultar categorías"}
					className="transition-none"
					data-prueba="alternar-categorias"
				>
					{ocultas ? "Mostrar categorías" : "Ocultar categorías"}
				</Boton>
			</div>

			<div className={ocultas ? "min-w-0 flex-1 sm:max-w-xs" : undefined}>{fotos}</div>

			{!ocultas && (
				<div className="hidden lg:block">
					<Lista categorias={categorias} />
				</div>
			)}

			{/* Por debajo de 1024 px: desplegable, cerrado de entrada. */}
			<details className="rounded-tarjeta border border-borde-sutil bg-superficie lg:hidden">
				<summary className={cn("flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-(length:--texto-pequeno) font-medium [&::-webkit-details-marker]:hidden", FOCO)}>
					<span>{`Categorías (${entero.format(categorias.length)})`}</span>
					<ChevronDown aria-hidden="true" className="size-4 stroke-[1.5]" />
				</summary>
				<div className="px-1 pb-2">
					<Lista categorias={categorias} />
				</div>
			</details>
		</div>
	);
}
