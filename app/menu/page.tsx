"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, PanelLeftClose, PanelLeftOpen, Phone, SearchX } from "lucide-react";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Buscador } from "@/components/ui/Buscador";
import { Esqueleto, EsqueletoLineas, ZonaCargando } from "@/components/ui/Esqueleto";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Imagen } from "@/components/ui/Imagen";
import { EncabezadoPublico } from "@/components/marca/EncabezadoPublico";
import { VolverArriba } from "@/components/carta/VolverArriba";
import { BotonDictado } from "@/components/pwa/BotonDictado";
import OnlineOnly from "@/components/pwa/OnlineOnly";
import { restaurantConfig } from "@/config/restaurant.config";
import { useFiltroLocal } from "@/hooks/useBusqueda";
import { formatearPrecio } from "@/lib/formato/precio";
import { registrarError } from "@/lib/registro/registrar-error";
import { cn } from "@/lib/utils";
import { presentarCarta } from "@/lib/formato/caja";
import { Aviso } from "@/components/ui/Aviso";
import { PanelLateral } from "@/components/ui/Dialogo";
import { guardarMesa, mesaPorId } from "@/lib/mesa/mesa-actual";

/**
 * La carta (`/menu`, PLAN 4.10). Cliente: pide las categorías a la ruta interna de siempre
 * (`GET /menu/categories/with-products` del API, directo desde D-32: ya no pasa por una ruta interna),
 * sin cambiar los enlaces de categoría y plato.
 *
 * - Carga con esqueletos del tamaño de lo que viene, sin «Cargando menú…» (D-20).
 * - Error cálido con «Reintentar» y «Llamar al restaurante»; nunca el texto de la excepción.
 * - Búsqueda en memoria con `Buscador` (sin tildes ni mayúsculas) y dictado por voz si el
 *   navegador lo admite. Los resultados enlazan al plato.
 * - Sin la foto de portada repetida de la landing ni la máscara en línea del diseño anterior.
 */
interface Plato {
	id: number;
	nombre: string;
	descripcion?: string;
	precio: string | number;
	imagenUrl?: string;
}
interface Categoria {
	id: number;
	nombre: string;
	imagenUrl?: string;
	platillos: Plato[];
}

const POR_SECCION = 4;
const precio = (p: Plato) => formatearPrecio(typeof p.precio === "number" ? p.precio : Number(p.precio));

export default function PaginaCarta() {
	return (
		<div className="contenedor-pagina pb-(--espacio-entre-secciones)">
			<EncabezadoPublico
				ruta="/menu"
				// El índice de secciones ya va fijo bajo la cabecera: las migas no se fijan aquí para no taparlo.
				className="static"
				titulo="La carta"
				entradilla="Recorre la carta por secciones o busca un plato por su nombre."
			/>
			<OnlineOnly what="la carta" extra={<Llamar />}>
				<Carta />
			</OnlineOnly>
		</div>
	);
}

function Llamar() {
	return (
		<BotonEnlace href={restaurantConfig.contact.phoneHref} variante="fantasma" icono={<Phone />}>
			Llamar al restaurante
		</BotonEnlace>
	);
}

/**
 * QR de la mesa (`/menu?mesa=<id>`): fija esa mesa para los pedidos en mesa y lo dice. Si el id no
 * es de una mesa activa, lo avisa para que la pidan en sala.
 */
function MesaDelQr() {
	const [mesa, setMesa] = useState<{ numero: string } | null | "no-existe">(null);
	useEffect(() => {
		const id = new URLSearchParams(window.location.search).get("mesa");
		if (!id) return;
		void mesaPorId(Number(id)).then((m) => {
			if (m) guardarMesa(m.numero);
			setMesa(m ?? "no-existe");
		});
	}, []);
	if (!mesa) return null;
	if (mesa === "no-existe")
		return (
			<Aviso tono="aviso" titulo="No reconocimos el QR de tu mesa">
				Elige tu mesa al pedir o pídela en sala.
			</Aviso>
		);
	return (
		<Aviso tono="info" titulo={`Estás en la mesa ${mesa.numero}`} data-prueba="mesa-del-qr">
			Lo que pidas «en mesa» llegará a ella.
		</Aviso>
	);
}

function Carta() {
	const [categorias, setCategorias] = useState<Categoria[]>([]);
	const [estado, setEstado] = useState<"cargando" | "error" | "lista">("cargando");
	const [consulta, setConsulta] = useState("");

	const cargar = useCallback(async () => {
		setEstado("cargando");
		try {
			const res = await fetch(`${(process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "")}/menu/categories/with-products`, { cache: "no-store" });
			if (!res.ok) throw new Error(`carta ${res.status}`);
			const datos: unknown = await res.json();
			setCategorias(Array.isArray(datos) ? presentarCarta(datos as Categoria[]) : []);
			setEstado("lista");
		} catch (error) {
			registrarError(error, "carta");
			setEstado("error");
		}
	}, []);

	useEffect(() => {
		// Carga inicial: el estado se actualiza cuando llega la respuesta.
		// eslint-disable-next-line react-hooks/set-state-in-effect
		void cargar();
	}, [cargar]);

	const platos = useMemo(
		() => categorias.flatMap((c) => (c.platillos ?? []).map((p) => ({ plato: p, categoria: c }))),
		[categorias],
	);
	const texto = useCallback(({ plato, categoria }: (typeof platos)[number]) => `${plato.nombre} ${plato.descripcion ?? ""} ${categoria.nombre}`, []);
	const { filtrados, pendiente } = useFiltroLocal(platos, consulta, texto);
	const buscando = consulta.trim().length > 0;

	if (estado === "error")
		return (
			<EstadoError
				titulo="No pudimos traer la carta"
				descripcion="A veces tarda un poco más de la cuenta. Vuelve a intentarlo o llámanos y te la contamos."
				alReintentar={cargar}
				accion={<Llamar />}
			/>
		);

	return (
		<div className="flex flex-col gap-(--espacio-2xl)">
			<MesaDelQr />
			<div className="flex items-end gap-2">
				<Buscador
					className="min-w-0 flex-1 md:max-w-[32rem]"
					etiqueta="Buscar en la carta"
					valor={consulta}
					alCambiar={setConsulta}
					marcador="Nombre del plato…"
					ocupado={pendiente}
					anuncio={
						buscando
							? filtrados.length === 0
								? `Sin resultados para «${consulta.trim()}»`
								: `${filtrados.length} ${filtrados.length === 1 ? "plato" : "platos"}`
							: undefined
					}
				/>
				<BotonDictado alDictar={setConsulta} />
			</div>

			<ZonaCargando cargando={estado === "cargando"} texto="Preparando la carta…">
				{estado === "cargando" ? (
					<EsqueletoCarta />
				) : categorias.length === 0 ? (
					<EstadoVacio titulo="Todavía no hay platos publicados" descripcion="Vuelve pronto o llámanos para conocer la carta del día." accion={<Llamar />} />
				) : buscando ? (
					<Resultados consulta={consulta.trim()} resultados={filtrados} alLimpiar={() => setConsulta("")} />
				) : (
					<Secciones categorias={categorias} />
				)}
			</ZonaCargando>
		</div>
	);
}

function EsqueletoCarta() {
	return (
		<div className="flex flex-col gap-(--espacio-2xl)">
			{[0, 1].map((i) => (
				<div key={i} className="grid gap-(--espacio-xl) md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
					<Esqueleto className="aspect-[4/3] w-full" />
					<div className="flex flex-col gap-4">
						<Esqueleto className="h-8 w-1/2" />
						<EsqueletoLineas lineas={6} />
					</div>
				</div>
			))}
		</div>
	);
}

/** Renglón de la carta impresa: nombre que lleva al plato, línea de puntos y precio tabular. */
function FilaPlato({ plato }: { plato: Plato }) {
	const cifra = precio(plato);
	return (
		<div className="relative flex min-h-11 flex-col gap-1 py-(--espacio-sm) has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-solid has-[a:focus-visible]:outline-foco">
			<div className="flex items-baseline">
				<Link
					href={`/menu/producto/${plato.id}`}
					className="min-w-0 font-titulos text-(length:--texto-titulo-interfaz) leading-[1.3] text-texto-principal no-underline decoration-acento decoration-1 underline-offset-4 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none al-pasar:underline"
				>
					{plato.nombre}
				</Link>
				<span aria-hidden="true" className="lider-puntos" />
				{cifra && <span className="shrink-0 text-(length:--texto-cifra-tabla) font-medium numeros-tabulares">{cifra}</span>}
			</div>
			{plato.descripcion && <p className="m-0 max-w-[60ch] text-(length:--texto-pequeno) leading-[1.5] text-texto-secundario [text-wrap:pretty]">{plato.descripcion}</p>}
		</div>
	);
}

/** Sección de la carta que ocupa la parte alta de la pantalla; solo presentación del índice. */
function useSeccionActiva(ids: string[], lista: React.RefObject<HTMLUListElement | null>) {
	const [activa, setActiva] = useState<string | null>(null);
	const clave = ids.join("|");
	useEffect(() => {
		const secciones = clave.split("|").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
		if (secciones.length === 0 || !("IntersectionObserver" in window)) return;
		const io = new IntersectionObserver(
			(entradas) => {
				const dentro = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
				if (dentro) setActiva(dentro.target.id);
			},
			{ rootMargin: "-25% 0px -65% 0px" },
		);
		secciones.forEach((e) => io.observe(e));
		return () => io.disconnect();
	}, [clave]);
	useEffect(() => {
		// Centra el enlace activo en el índice sin mover la página: en la franja horizontal (móvil) y en
		// la columna lateral con su propio desplazamiento (escritorio), para no tener que buscarlo.
		const ul = lista.current;
		const nav = ul?.parentElement;
		const enlace = ul?.querySelector<HTMLElement>('[aria-current="true"]');
		if (!ul || !nav || !enlace) return;
		const reducido =
			document.documentElement.dataset.movimiento === "reducido" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const behavior: ScrollBehavior = reducido ? "auto" : "smooth";
		if (ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: enlace.offsetLeft - ul.clientWidth / 2 + enlace.clientWidth / 2, behavior });
		const caja = nav.getBoundingClientRect();
		const objetivo = enlace.getBoundingClientRect();
		if (nav.scrollHeight > nav.clientHeight)
			nav.scrollTo({ top: nav.scrollTop + objetivo.top - caja.top - nav.clientHeight / 2 + objetivo.height / 2, behavior });
	}, [activa, lista]);
	return activa;
}

/** Índice de la carta en móvil: botón fijo con la sección actual que abre un panel a la izquierda. */
function IndiceMovil({ categorias, activa }: { categorias: Categoria[]; activa: string | null | undefined }) {
	const [abierto, setAbierto] = useState(false);
	const actual = categorias.find((c) => `seccion-${c.id}` === activa)?.nombre;
	const ir = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
		e.preventDefault();
		setAbierto(false);
		// Tras cerrar el panel (que bloquea el desplazamiento), se baja a la sección.
		setTimeout(() => {
			document.getElementById(id)?.scrollIntoView({ block: "start" });
			history.replaceState(null, "", `#${id}`);
		}, 50);
	};
	return (
		<div className="sticky top-(--alto-cabecera) z-20 -mx-(--margen-pagina) flex items-center border-b border-borde-sutil bg-fondo px-(--margen-pagina) lg:hidden" data-prueba="indice-movil">
			<PanelLateral
				lado="inicio"
				abierto={abierto}
				alCambiarAbierto={setAbierto}
				titulo="Categorías"
				disparador={
					<button
						type="button"
						className="inline-flex min-h-11 min-w-0 items-center gap-2 text-(length:--texto-pequeno) font-semibold uppercase tracking-[0.08em] text-texto-secundario al-pasar:text-texto-principal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco [&_svg]:size-4 [&_svg]:shrink-0"
					>
						<PanelLeftOpen aria-hidden="true" />
						<span>Categorías</span>
						{actual && <span className="truncate font-normal normal-case tracking-normal text-texto-principal">{`· ${actual}`}</span>}
					</button>
				}
			>
				<nav aria-label="Secciones de la carta">
					<ul className="m-0 flex list-none flex-col gap-1 p-0">
						{categorias.map((c) => (
							<li key={c.id}>
								<a
									href={`#seccion-${c.id}`}
									onClick={(e) => ir(e, `seccion-${c.id}`)}
									aria-current={activa === `seccion-${c.id}` ? "true" : undefined}
									className="enlace-subrayado flex min-h-11 items-center text-texto-secundario al-pasar:text-texto-principal aria-[current=true]:font-semibold aria-[current=true]:text-texto-principal aria-[current=true]:decoration-acento aria-[current=true]:decoration-2"
								>
									{c.nombre}
								</a>
							</li>
						))}
					</ul>
				</nav>
			</PanelLateral>
		</div>
	);
}

function Secciones({ categorias }: { categorias: Categoria[] }) {
	const lista = useRef<HTMLUListElement>(null);
	const activa = useSeccionActiva(categorias.map((c) => `seccion-${c.id}`), lista);
	// «Ocultar índice»: el botón se queda en su lugar (fijo al desplazar) y la carta toma el ancho.
	const [indiceVisible, setIndiceVisible] = useState(true);
	return (
		<div
			className={cn(
				"flex flex-col gap-(--espacio-lg) lg:grid lg:items-start lg:gap-(--espacio-2xl)",
				indiceVisible ? "lg:grid-cols-[12rem_minmax(0,1fr)]" : "lg:grid-cols-[auto_minmax(0,1fr)]",
			)}
		>
			{/* En móvil el índice va oculto: un botón fijo bajo la cabecera lo abre como panel lateral izquierdo,
			    en vertical. Desde 1024 px, columna lateral fija con su propio desplazamiento (Fase 4.7). */}
			<IndiceMovil categorias={categorias} activa={activa} />
			<nav
				aria-label="Secciones de la carta"
				className="sticky top-(--alto-cabecera) z-20 -mx-(--margen-pagina) flex items-center gap-x-(--espacio-md) border-b border-borde-sutil bg-fondo px-(--margen-pagina) max-lg:hidden lg:top-[calc(var(--alto-cabecera)+var(--espacio-lg))] lg:mx-0 lg:max-h-[calc(100dvh-var(--alto-cabecera)-2*var(--espacio-lg))] lg:block lg:overflow-y-auto lg:border-b-0 lg:px-0"
			>
				<button
					type="button"
					aria-expanded={indiceVisible}
					aria-controls="indice-carta"
					onClick={() => setIndiceVisible((v) => !v)}
					className="inline-flex min-h-11 min-w-11 shrink-0 items-center gap-2 text-(length:--texto-pequeno) font-semibold uppercase tracking-[0.08em] text-texto-secundario al-pasar:text-texto-principal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco [&_svg]:size-4"
				>
					{indiceVisible ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
					<span className="max-lg:sr-only">{indiceVisible ? "Ocultar índice" : "Mostrar índice"}</span>
				</button>
				<ul
					ref={lista}
					id="indice-carta"
					hidden={!indiceVisible}
					className="m-0 flex min-w-0 flex-1 list-none gap-x-(--espacio-lg) overflow-x-auto p-0 [scrollbar-width:thin] lg:flex-col lg:gap-y-1 lg:overflow-x-visible"
				>
					{categorias.map((c) => (
						<li key={c.id} className="shrink-0">
							<a
								href={`#seccion-${c.id}`}
								aria-current={activa === `seccion-${c.id}` ? "true" : undefined}
								className="enlace-subrayado inline-flex min-h-11 items-center whitespace-nowrap text-texto-secundario transition-colors duration-(--duracion-breve) al-pasar:text-texto-principal aria-[current=true]:font-semibold aria-[current=true]:text-texto-principal aria-[current=true]:decoration-acento aria-[current=true]:decoration-2 lg:whitespace-normal"
							>
								{c.nombre}
							</a>
						</li>
					))}
				</ul>
			</nav>
			<div className="flex min-w-0 flex-col gap-(--espacio-2xl)">
			{categorias.map((c, i) => {
				// Sin foto propia, la del primer plato que la tenga; si ninguna, el respaldo de Imagen.
				const foto = c.imagenUrl || c.platillos?.find((p) => p.imagenUrl)?.imagenUrl;
				const platos = (c.platillos ?? []).slice(0, POR_SECCION);
				return (
					<section
						key={c.id}
						id={`seccion-${c.id}`}
						aria-labelledby={`seccion-${c.id}-titulo`}
						className={cn(
							"grid scroll-mt-[calc(var(--alto-cabecera)+3.5rem)] items-start lg:scroll-mt-[calc(var(--alto-cabecera)+var(--espacio-md))] gap-(--espacio-xl) border-t border-borde-sutil pt-(--espacio-2xl)",
							// La foto va siempre en la columna estrecha, a la izquierda o a la derecha. Sin ninguna foto
							// en la sección, solo la carta impresa a todo el ancho (cero cajas vacías).
							foto && (i % 2 === 1 ? "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]"),
						)}
					>
						{foto && (
							<div className={i % 2 === 1 ? "md:order-2" : undefined}>
								<div className="lamina-fotografia aspect-[16/7] md:aspect-[4/3]">
									<Imagen src={foto} alt={c.nombre} fill sizes="(min-width: 48rem) 40vw, 100vw" className="object-cover" />
								</div>
							</div>
						)}
						<div className="flex flex-col gap-(--espacio-sm)">
							<span aria-hidden="true" className="numero-lote">
									Nº {String(i + 1).padStart(2, "0")}
								</span>
								<h2 id={`seccion-${c.id}-titulo`} className="m-0 font-titulos text-(length:--texto-titulo-2) font-normal leading-[1.15]">
								{c.nombre}
							</h2>
							<span aria-hidden="true" className="filete-doble mb-(--espacio-xs)" />
								{platos.length > 0 ? (
								<div className={cn("flex flex-col border-s-2 border-acento ps-(--espacio-md)", !foto && "max-w-3xl")}>
									{platos.map((p) => (
										<FilaPlato key={p.id} plato={p} />
									))}
								</div>
							) : (
								<p className="m-0 text-texto-secundario">Esta sección todavía no tiene platos publicados.</p>
							)}
							<div className="pt-(--espacio-xs)">
								<BotonEnlace
									href={`/menu/categoria/${c.id}?bg=${encodeURIComponent(c.imagenUrl || "")}`}
									variante="fantasma"
									icono={<ArrowRight />}
									posicionIcono="fin"
									className="-ms-3"
								>
									{`Ver toda la sección${(c.platillos?.length ?? 0) > POR_SECCION ? ` (${c.platillos.length})` : ""}`}
								</BotonEnlace>
							</div>
						</div>
					</section>
				);
			})}
			</div>
			<VolverArriba />
		</div>
	);
}

function Resultados({
	consulta,
	resultados,
	alLimpiar,
}: {
	consulta: string;
	resultados: { plato: Plato; categoria: Categoria }[];
	alLimpiar: () => void;
}) {
	if (resultados.length === 0)
		return (
			<EstadoVacio
				icono={<SearchX />}
				titulo={`Ningún plato coincide con «${consulta}»`}
				descripcion="Prueba con otra palabra o recorre la carta por secciones."
				accion={
					<button type="button" onClick={alLimpiar} className="enlace-subrayado min-h-11 text-texto-principal">
						Ver toda la carta
					</button>
				}
			/>
		);
	return (
		<ul className="m-0 flex max-w-3xl list-none flex-col p-0" aria-label={`Resultados para «${consulta}»`}>
			{resultados.map(({ plato, categoria }) => (
				<li key={`${categoria.id}-${plato.id}`}>
					<p className="texto-rotulo m-0 mt-(--espacio-md) text-texto-tenue">{categoria.nombre}</p>
					<div className="border-s-2 border-acento ps-(--espacio-md)">
							<FilaPlato plato={plato} />
						</div>
				</li>
			))}
		</ul>
	);
}
