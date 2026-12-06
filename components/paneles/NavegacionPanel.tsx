"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Pin, PinOff } from "lucide-react";
import { conFijados } from "@/config/navigation/fijados";
import type { NavItem, SidebarSection } from "@/config/navigation/tipos";
import { cn } from "@/lib/utils";

/**
 * Navegación de los paneles (DESIGN.md § Navigation y § Paneles; PLAN-AMPLIACION D-29). Las
 * entradas llegan por rol desde `config/navigation/*` (ver `navegacionDeRol`).
 *
 * - Nada se pliega ni se esconde: las entradas con hijos son un rótulo y sus hijos se ven siempre.
 * - `lateral` (desde 1024 px): lista vertical con rótulo de grupo; la activa lleva relleno
 *   `--color-superficie-cafe` y el filete de acento al inicio (cambia el relleno, no solo el tinte).
 * - `lateral` con `soloIconos`: la barra contraída (4.5 rem), solo los iconos; cada enlace conserva su
 *   nombre (texto para lectores y `title`) y los hijos de un grupo llevan el nombre del grupo. Sin
 *   animaciones: el cambio es inmediato.
 * - Por debajo de 1024 px no hay barra lateral: la misma lista `lateral` se abre en un panel lateral
 *   desde el botón de la barra superior (`MenuNavegacionPanel`) y `alNavegar` lo cierra al elegir una entrada.
 * - Fijados: con `alAlternarFijado`, cada entrada lleva un botón para fijarla; las fijadas salen de su
 *   grupo y se ven arriba en «Fijados» (`conFijados`); al desfijarlas vuelven a su grupo. La barra
 *   contraída solo agrupa, no ofrece fijar.
 * - `<Link>` con `aria-current="page"` en la activa: la de ruta más concreta que coincide con la
 *   actual (y con su consulta, si la lleva).
 */
export interface NavegacionPanelProps {
	secciones: SidebarSection[];
	etiqueta?: string;
	/** Barra contraída, solo iconos (la barra lateral desde 1024 px). */
	soloIconos?: boolean;
	/** Claves de las entradas fijadas, en orden. */
	fijados?: string[];
	/** Fija o desfija una entrada; sin él no se ofrece fijar. */
	alAlternarFijado?: (clave: string) => void;
	/** Se llama al elegir una entrada (el panel del menú se cierra con él). */
	alNavegar?: () => void;
	/** Ruta con consulta que se toma como actual (catálogo y pruebas); por defecto, la del navegador. */
	rutaActual?: string;
	className?: string;
}

/** La entrada activa: la de ruta más larga que contiene la actual y cuya consulta coincide. */
export function claveActiva(secciones: SidebarSection[], ruta: string, busqueda: URLSearchParams): string | null {
	let mejor: { clave: string; puntos: number } | null = null;
	const visitar = (item: NavItem) => {
		item.children?.forEach(visitar);
		if (!item.href) return;
		const [camino, consulta = ""] = item.href.split("?");
		if (ruta !== camino && !ruta.startsWith(`${camino}/`)) return;
		const pedidos = new URLSearchParams(consulta);
		for (const [k, v] of pedidos) if (busqueda.get(k) !== v) return;
		// Sin consulta propia, no gana a una hermana cuya consulta sí coincide.
		const puntos = camino.length * 10 + [...pedidos].length;
		if (!mejor || puntos > mejor.puntos) mejor = { clave: item.key, puntos };
	};
	secciones.forEach((s) => s.items.forEach(visitar));
	return (mejor as { clave: string } | null)?.clave ?? null;
}

const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foco";
const ICONO = "[&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";
const ROTULO = "m-0 font-texto text-(length:--texto-etiqueta) font-semibold uppercase leading-[1.2] tracking-[0.16em] text-texto-tenue";

const ENLACE_LATERAL =
	"flex min-h-11 w-full items-center gap-3 rounded-control border-s-2 border-transparent px-3 font-texto text-(length:--texto-pequeno) font-medium no-underline " +
	`text-texto-secundario transition-colors duration-(--duracion-breve) ease-estandar al-pasar:bg-superficie-cafe al-pasar:text-texto-principal ${FOCO} ${ICONO}`;
const ENLACE_ICONO =
	"flex size-11 items-center justify-center rounded-control border border-transparent text-texto-secundario no-underline " +
	`al-pasar:bg-superficie-cafe al-pasar:text-texto-principal ${FOCO} ${ICONO}`;
const ACTIVA = "border-acento bg-superficie-cafe text-texto-principal";

interface FijarProps {
	/** Claves fijadas (para elegir el icono y el nombre del botón). */
	fijados?: Set<string>;
	alAlternarFijado?: (clave: string) => void;
}

function Enlace({ item, activa, alNavegar, fijados, alAlternarFijado }: { item: NavItem; activa: string | null; alNavegar?: () => void } & FijarProps) {
	const actual = item.key === activa;
	const fijado = fijados?.has(item.key) ?? false;
	const nombre = item.label || "apartado";
	return (
		<li className="group relative min-w-0">
			<Link href={item.href ?? "#"} aria-current={actual ? "page" : undefined} onClick={alNavegar} className={cn(ENLACE_LATERAL, alAlternarFijado && "pe-11", actual && ACTIVA)}>
				{item.icon}
				<span className="min-w-0 truncate">{item.label}</span>
			</Link>
			{alAlternarFijado && (
				<button
					type="button"
					onClick={() => alAlternarFijado(item.key)}
					aria-pressed={fijado}
					aria-label={fijado ? `Desfijar ${nombre}` : `Fijar ${nombre}`}
					title={fijado ? "Desfijar" : "Fijar"}
					className={cn(
						"absolute inset-e-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-control border-0 bg-transparent text-texto-tenue",
						"opacity-0 hover:text-texto-principal focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100",
						fijado && "opacity-100",
						FOCO,
						"[&_svg]:size-4 [&_svg]:stroke-[1.5]",
					)}
					data-prueba={`fijar-${item.key}`}
				>
					{fijado ? <PinOff aria-hidden /> : <Pin aria-hidden />}
				</button>
			)}
		</li>
	);
}

/** Barra lateral: grupos con su rótulo; las entradas con hijos, rótulo con icono y los hijos debajo. */
function Lateral({ secciones, activa, alNavegar, fijados, alAlternarFijado }: { secciones: SidebarSection[]; activa: string | null; alNavegar?: () => void } & FijarProps) {
	return (
		<div className="flex flex-col gap-6">
			{secciones.map((s) => (
				<div key={s.label} className="flex flex-col gap-1">
					{/* Rótulo, no encabezado: la barra lateral va antes del h1 de la página. */}
					<p className={cn(ROTULO, "px-3 pb-1")}>{s.label}</p>
					<ul aria-label={s.label} className="m-0 flex list-none flex-col gap-0.5 p-0">
						{s.items.map((item) =>
							item.children?.length ? (
								<li key={item.key} className="flex flex-col gap-0.5">
									<p className={cn("m-0 flex min-h-11 items-center gap-3 px-3 font-texto text-(length:--texto-pequeno) font-medium text-texto-principal", ICONO)}>
										{item.icon}
										{item.label}
									</p>
									<ul aria-label={item.label} className="m-0 flex list-none flex-col gap-0.5 p-0 ps-8">
										{item.children.map((h) => (
											<Enlace key={h.key} item={{ ...h, icon: null }} activa={activa} alNavegar={alNavegar} fijados={fijados} alAlternarFijado={alAlternarFijado} />
										))}
									</ul>
								</li>
							) : (
								<Enlace key={item.key} item={item} activa={activa} alNavegar={alNavegar} fijados={fijados} alAlternarFijado={alAlternarFijado} />
							),
						)}
					</ul>
				</div>
			))}
		</div>
	);
}

/** Hojas de un grupo: las entradas simples y los hijos, estos con el nombre del grupo («Inventario: existencias»). */
const hojasDe = (items: NavItem[]) => items.flatMap((item) => (item.children?.length ? item.children.map((h) => ({ ...h, label: `${item.label}: ${h.label.toLowerCase()}` })) : [item]));

/** Barra contraída: un icono por entrada, los grupos separados por un filete (sin rótulos). */
function LateralIconos({ secciones, activa }: { secciones: SidebarSection[]; activa: string | null }) {
	return (
		<div className="flex flex-col gap-2">
			{secciones.map((s, i) => (
				<ul key={s.label} aria-label={s.label} className={cn("m-0 flex list-none flex-col items-center gap-0.5 p-0", i > 0 && "border-t border-borde-sutil pt-2")}>
					{hojasDe(s.items).map((item) => (
						<li key={item.key}>
							<Link href={item.href ?? "#"} title={item.label} aria-current={item.key === activa ? "page" : undefined} className={cn(ENLACE_ICONO, item.key === activa && ACTIVA)}>
								{item.icon}
								<span className="solo-lectores">{item.label}</span>
							</Link>
						</li>
					))}
				</ul>
			))}
		</div>
	);
}

type PropsLista = { secciones: SidebarSection[]; soloIconos?: boolean; alNavegar?: () => void; fijados?: Set<string>; alAlternarFijado?: (clave: string) => void };

function Lista({ secciones, activa, soloIconos, alNavegar, fijados, alAlternarFijado }: PropsLista & { activa: string | null }) {
	return soloIconos ? <LateralIconos secciones={secciones} activa={activa} /> : <Lateral secciones={secciones} activa={activa} alNavegar={alNavegar} fijados={fijados} alAlternarFijado={alAlternarFijado} />;
}

/** Con la consulta del navegador: `useSearchParams` necesita un `Suspense` por encima. */
function ConConsulta(props: PropsLista) {
	const ruta = usePathname();
	const busqueda = useSearchParams();
	return <Lista {...props} activa={claveActiva(props.secciones, ruta, new URLSearchParams(busqueda.toString()))} />;
}

/** Mientras llega la consulta: la activa solo por ruta. */
function SoloRuta(props: PropsLista) {
	const ruta = usePathname();
	return <Lista {...props} activa={claveActiva(props.secciones, ruta, new URLSearchParams())} />;
}

export function NavegacionPanel({ secciones: seccionesBase, etiqueta = "Navegación del panel", soloIconos, alNavegar, rutaActual, fijados = [], alAlternarFijado, className }: NavegacionPanelProps) {
	const secciones = conFijados(seccionesBase, fijados);
	const extra = { fijados: new Set(fijados), alAlternarFijado };
	let contenido;
	if (rutaActual !== undefined) {
		const [ruta, consulta = ""] = rutaActual.split("?");
		contenido = <Lista secciones={secciones} soloIconos={soloIconos} alNavegar={alNavegar} {...extra} activa={claveActiva(secciones, ruta, new URLSearchParams(consulta))} />;
	} else {
		contenido = (
			<Suspense fallback={<SoloRuta secciones={secciones} soloIconos={soloIconos} alNavegar={alNavegar} {...extra} />}>
				<ConConsulta secciones={secciones} soloIconos={soloIconos} alNavegar={alNavegar} {...extra} />
			</Suspense>
		);
	}
	return (
		<nav aria-label={etiqueta} className={className}>
			{contenido}
		</nav>
	);
}
