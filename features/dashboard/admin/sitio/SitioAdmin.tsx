"use client";

import { useEffect, useState } from "react";
import { Plus, Save } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Boton } from "@/components/ui/Boton";
import { AreaTexto, Campo, Selector } from "@/components/ui/Campo";
import { EstadoError } from "@/components/ui/EstadoError";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { SubidaImagen } from "@/features/dashboard/admin/comun/SubidaImagen";
import { Imagen } from "@/components/ui/Imagen";
import { restaurantConfig } from "@/config/restaurant.config";
import { useCarga } from "@/hooks/useCarga";
import { api, APIError } from "@/lib/api";
import { pedirPanel } from "@/lib/paneles/api-panel";
import { registrarError } from "@/lib/registro/registrar-error";
import { normalizarCarta } from "@/lib/publico/carta";
import { VistaPrevia } from "./VistaPrevia";
import { CAMPOS_TEXTO, type CampoTexto, type TextosSitio } from "@/lib/publico/sitio-cliente";

/**
 * Sitio web (P1.5): imágenes de la portada (hasta 5, en carrusel), de inicio de sesión y de registro,
 * el color que se ve mientras cargan, el teléfono y WhatsApp del restaurante, y qué platillos salen
 * en «Platos de la casa» y en la galería de «Nosotros» (vacío = se eligen solos).
 * `GET /sitio` y `PUT /sitio` (solo admin); las imágenes suben firmadas a la carpeta `landing`.
 */
interface ImagenSitio {
	url: string;
	publicId: string;
	alt: string;
}
interface Sitio {
	portada: ImagenSitio[];
	login: ImagenSitio | null;
	registro: ImagenSitio | null;
	colorRespaldo: string;
	telefono: string | null;
	whatsapp: string | null;
	direccion?: string | null;
	textos?: Partial<TextosSitio>;
	landing?: { menu: number[]; galeria: number[] };
}
/** Lugares a la vista (los que caben sin carrusel) y tope (el mismo que valida el API). */
const LUGARES = { menu: 4, galeria: 3 } as const;
const MAX_LUGARES = { menu: 12, galeria: 9 } as const;
type Seccion = keyof typeof LUGARES;
/**
 * Cada lugar guarda un id o 0 («Sin elegir»); al guardar se quitan los vacíos y repetidos. Siempre hay
 * un lugar libre más al final (hasta el tope) para agregar otro platillo.
 */
const lugares = (ids: number[] | undefined, seccion: Seccion) => {
	const elegidos = (ids ?? []).filter((id) => id > 0);
	const n = Math.min(MAX_LUGARES[seccion], Math.max(LUGARES[seccion], elegidos.length + 1));
	return Array.from({ length: n }, (_, i) => elegidos[i] ?? 0);
};
const sinVacios = (ids: number[]) => ids.filter((id, i) => id > 0 && ids.indexOf(id) === i);
/**
 * Textos editables por sección: etiqueta, tope (el mismo que valida el API) y el texto de siempre
 * como ejemplo. Vacío = el texto de siempre.
 */
const GRUPOS_TEXTO: { seccion: string; campos: { campo: CampoTexto; etiqueta: string; max: number; porDefecto: string; largo?: boolean }[] }[] = [
	{ seccion: "Portada", campos: [
		{ campo: "titulo", etiqueta: "Titular", max: 80, porDefecto: "Cocina mexicana con alma" },
		{ campo: "subtitulo", etiqueta: "Entradilla", max: 200, porDefecto: "Comida mexicana en el centro de Huejutla, servida a su tiempo. Sabor con alma, sin prisa." },
	] },
	{ seccion: "Nosotros", campos: [
		{ campo: "nosotrosTitulo", etiqueta: "Título", max: 80, porDefecto: "Una casa con nombre de caballero andante" },
		{ campo: "nosotrosEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "Comida mexicana en el centro de Huejutla de Reyes, servida sin prisa." },
		{ campo: "nosotros", etiqueta: "Párrafo", max: 600, largo: true, porDefecto: "En El Quijote cocinamos con calma y servimos con cuidado. La carta reúne cocina nacional e internacional, con la comida mexicana al centro de la mesa." },
		{ campo: "nosotrosCierre", etiqueta: "Frase final", max: 300, porDefecto: "Queremos que cada visita sea una sobremesa que apetezca alargar." },
	] },
	{ seccion: "Menú", campos: [
		{ campo: "menuTitulo", etiqueta: "Título", max: 80, porDefecto: "Platos de la casa" },
		{ campo: "menuEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "Una selección de la carta. El resto te espera en la carta completa." },
	] },
	{ seccion: "Promociones", campos: [
		{ campo: "promocionesTitulo", etiqueta: "Título", max: 80, porDefecto: "Para esta temporada" },
		{ campo: "promocionesEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "Las propuestas vigentes de la casa." },
	] },
	{ seccion: "Reservas", campos: [
		{ campo: "reservasTitulo", etiqueta: "Título", max: 80, porDefecto: "Tu mesa, a tu hora" },
		{ campo: "reservasEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "Elige el día, la hora y el número de comensales, y escoge tu mesa en el plano de la sala." },
	] },
	{ seccion: "Pedir", campos: [
		{ campo: "pedirTitulo", etiqueta: "Título", max: 80, porDefecto: "Pide en tu mesa o en tu casa" },
		{ campo: "pedirEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "La misma carta, en la sala o en tu puerta." },
	] },
	{ seccion: "Visítanos", campos: [
		{ campo: "visitanosTitulo", etiqueta: "Título", max: 80, porDefecto: "Te esperamos en el centro" },
		{ campo: "visitanosEntradilla", etiqueta: "Entradilla", max: 200, porDefecto: "En la plazuela Hidalgo, en el corazón de Huejutla de Reyes." },
	] },
];
/** El texto de siempre de cada campo. */
const POR_DEFECTO_TEXTO = Object.fromEntries(GRUPOS_TEXTO.flatMap((g) => g.campos.map((c) => [c.campo, c.porDefecto]))) as Record<CampoTexto, string>;
const VACIA: ImagenSitio = { url: "", publicId: "", alt: "" };
const MAX_PORTADA = 5;

/** La foto que se ve hoy en la página cuando no hay una propia: la de siempre. */
function FotoActual({ src, recorte, titulo }: { src: string; recorte?: string; titulo: string }) {
	return (
		<figure className="m-0 flex flex-col gap-(--espacio-xs)">
			<div className="relative aspect-[16/10] w-full max-w-[22rem] overflow-hidden rounded-control border border-borde-sutil">
				<Imagen src={src} recorte={recorte} alt={`${titulo}: la foto de siempre`} fill sizes="22rem" className="object-cover" />
			</div>
			<figcaption className="text-(length:--texto-pequeno) text-texto-secundario">Así se ve hoy: la foto de siempre. Sube otra para cambiarla.</figcaption>
		</figure>
	);
}

function EditorImagen({
	titulo,
	valor,
	alCambiar,
	alQuitar,
	actual,
}: {
	titulo: string;
	valor: ImagenSitio;
	alCambiar: (v: ImagenSitio) => void;
	alQuitar?: () => void;
	/** Foto que se ve hoy si no se sube ninguna. */
	actual?: { src: string; recorte?: string };
}) {
	return (
		<div className="flex flex-col gap-(--espacio-sm) rounded-tarjeta border border-borde-sutil p-(--espacio-md)">
			{!valor.url && actual && <FotoActual src={actual.src} recorte={actual.recorte} titulo={titulo} />}
			<SubidaImagen destino="landing" valor={valor} alCambiar={(v) => alCambiar({ ...valor, ...v })} textoAlternativo={valor.alt || titulo} />
			<Campo etiqueta={`Descripción de la imagen (${titulo.toLowerCase()})`} value={valor.alt} onChange={(e) => alCambiar({ ...valor, alt: e.target.value })} maxLength={150} ayuda="Para lectores de pantalla: qué se ve en la foto." />
			{alQuitar && (
				<Boton variante="fantasma" tamano="compacto" onClick={alQuitar}>
					{`Quitar ${titulo.toLowerCase()}`}
				</Boton>
			)}
		</div>
	);
}

export function SitioAdmin() {
	const [carga, recargar] = useCarga(() => pedirPanel<Sitio>("/sitio"), "sitio: cargar");
	const [f, setF] = useState<Sitio | null>(null);
	const [guardando, setGuardando] = useState(false);
	const [errores, setErrores] = useState<string[]>([]);
	const { notificar } = useNotificaciones();
	// La carta, para elegir los platillos de la landing.
	const [carta] = useCarga(async () => normalizarCarta(await pedirPanel<unknown>("/menu/categories/with-products")), "sitio: carta");
	const opcionesPlato = [
		{ valor: "0", texto: "Sin elegir" },
		...(carta.estado === "listo" ? carta.datos : []).flatMap((c) => c.platillos.map((p) => ({ valor: String(p.id), texto: `${c.nombre} · ${p.nombre}` }))),
	];
	function elegirPlato(seccion: Seccion, lugar: number, id: number) {
		setF((prev) => {
			if (!prev) return prev;
			const actual = { menu: lugares(prev.landing?.menu, "menu"), galeria: lugares(prev.landing?.galeria, "galeria") };
			actual[seccion][lugar] = id;
			return { ...prev, landing: actual };
		});
	}

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- copia editable de lo que llegó del API
		if (carga.estado === "listo" && carga.datos) setF(carga.datos);
	}, [carga]);

	function cambiarTexto(campo: CampoTexto, valor: string) {
		setF((prev) => (prev ? { ...prev, textos: { ...prev.textos, [campo]: valor } } : prev));
	}

	async function guardar() {
		if (!f) return;
		const conImagen = (i: ImagenSitio | null) => (i && i.url ? { ...i, alt: i.alt.trim() || "Fotografía de El Quijote" } : null);
		const cuerpo = {
			portada: f.portada.map(conImagen).filter(Boolean),
			login: conImagen(f.login),
			registro: conImagen(f.registro),
			colorRespaldo: f.colorRespaldo,
			telefono: (f.telefono ?? "").trim(),
			whatsapp: (f.whatsapp ?? "").trim() || null,
			// Vacía no se envía: el API conserva la guardada.
			...((f.direccion ?? "").trim() ? { direccion: (f.direccion ?? "").trim() } : {}),
			// Igual al de siempre (o vacío) = sin texto propio: si el de siempre cambia, la página lo sigue.
			textos: Object.fromEntries(
				CAMPOS_TEXTO.map((c) => {
					const texto = f.textos?.[c]?.trim() || null;
					return [c, texto && texto !== POR_DEFECTO_TEXTO[c] ? texto : null];
				}),
			),
			landing: { menu: sinVacios(f.landing?.menu ?? []), galeria: sinVacios(f.landing?.galeria ?? []) },
		};
		setGuardando(true);
		setErrores([]);
		try {
			setF(await api.put<Sitio>("/sitio", cuerpo));
			notificar({ tono: "exito", titulo: "Sitio web guardado", descripcion: "La portada y los datos de contacto ya se ven en la página." });
		} catch (e) {
			registrarError(e, "sitio: guardar");
			// Los mensajes de validación del API traen la ruta del campo («portada.0.…»): se muestra solo el texto.
			const detalles = e instanceof APIError ? e.details.map((d) => d.replace(/^[\w.]+\./, "")) : [];
			setErrores(detalles.length ? detalles : ["No se pudo guardar. Vuelve a intentarlo en un momento."]);
		} finally {
			setGuardando(false);
		}
	}

	if (carga.estado === "error") return <EstadoError titulo="No pudimos traer la configuración del sitio" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} />;
	if (!f) return null;

	// Lo que se está editando, con la forma de `GET /sitio`, para la vista previa.
	const limpio = (t: string | null | undefined) => t?.trim() || null;
	const borrador = {
		portada: f.portada.filter((i) => i.url).map(({ url, alt }) => ({ url, alt })),
		login: f.login?.url || null,
		registro: f.registro?.url || null,
		colorRespaldo: f.colorRespaldo || null,
		telefono: limpio(f.telefono),
		whatsapp: limpio(f.whatsapp),
		direccion: limpio(f.direccion),
		textos: Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, limpio(f.textos?.[c])])) as TextosSitio,
		landing: { menu: sinVacios(f.landing?.menu ?? []), galeria: sinVacios(f.landing?.galeria ?? []) },
	};

	return (
		<PlantillaPanel
			titulo="Sitio web"
			barra={<span />}
			descripcion="Fotos, textos y platillos de la página principal, fotos del inicio de sesión y del registro, y los datos de contacto. Cada parte muestra lo que se ve hoy."
			acciones={
				<Boton icono={<Save />} cargando={guardando} textoCargando="Guardando…" className="min-h-12" onClick={() => void guardar()}>
					Guardar cambios
				</Boton>
			}
		>
			<div className="grid items-start gap-(--espacio-lg) xl:grid-cols-2">
			<div className="@container flex min-w-0 flex-col gap-(--espacio-lg)">
			{errores.length > 0 && (
				<ul role="alert" className="m-0 flex list-none flex-col gap-1 rounded-tarjeta border border-error p-(--espacio-md) text-error">
					{errores.map((e) => (
						<li key={e}>{e}</li>
					))}
				</ul>
			)}
			<BloquePanel plegable abierto titulo="Portada" descripcion={`Hasta ${MAX_PORTADA} fotos; con más de una, pasan solas. Sin fotos se usa la de siempre.`}>
				{f.portada.length === 0 && (
					<FotoActual src={restaurantConfig.images.portada} recorte={restaurantConfig.images.recortePortada} titulo="Portada" />
				)}
				<div className="grid grid-cols-1 gap-(--espacio-md) @2xl:grid-cols-2">
					{f.portada.map((img, i) => (
						<EditorImagen
							key={i}
							titulo={`Foto ${i + 1} de la portada`}
							valor={img}
							alCambiar={(v) => setF({ ...f, portada: f.portada.map((x, j) => (j === i ? v : x)) })}
							alQuitar={() => setF({ ...f, portada: f.portada.filter((_, j) => j !== i) })}
						/>
					))}
				</div>
				{f.portada.length < MAX_PORTADA && (
					<Boton variante="secundario" icono={<Plus />} onClick={() => setF({ ...f, portada: [...f.portada, { ...VACIA }] })}>
						Añadir foto a la portada
					</Boton>
				)}
			</BloquePanel>
			<BloquePanel plegable titulo="Inicio de sesión y registro" descripcion="Sin foto se usa la de siempre.">
				<div className="grid grid-cols-1 gap-(--espacio-md) @2xl:grid-cols-2">
					<EditorImagen titulo="Foto del inicio de sesión" valor={f.login ?? VACIA} alCambiar={(v) => setF({ ...f, login: v })} actual={{ src: restaurantConfig.images.fondoAcceso }} />
					<EditorImagen titulo="Foto del registro" valor={f.registro ?? VACIA} alCambiar={(v) => setF({ ...f, registro: v })} actual={{ src: restaurantConfig.images.fondoAcceso }} />
				</div>
			</BloquePanel>
			<BloquePanel plegable titulo="Textos de la página" descripcion="Cada campo muestra el texto que se ve hoy en la página. Cámbialo y guarda; si lo borras, vuelve el de siempre.">
				<div className="flex flex-col gap-(--espacio-lg)">
					{GRUPOS_TEXTO.map(({ seccion, campos }) => (
						<fieldset key={seccion} className="m-0 flex flex-col gap-(--espacio-md) border-0 p-0">
							<legend className="mb-(--espacio-sm) font-semibold">{seccion}</legend>
							{campos.map(({ campo, etiqueta, max, porDefecto, largo }) => {
								const props = {
									etiqueta: `${etiqueta} de «${seccion}»`,
									opcional: true,
									// El que se ve hoy: el guardado o, si no hay, el de siempre.
									value: f.textos?.[campo] ?? porDefecto,
									placeholder: porDefecto,
								};
								return largo ? (
									<AreaTexto key={campo} {...props} maxLength={max} onChange={(e) => cambiarTexto(campo, e.target.value)} rows={4} />
								) : (
									<Campo key={campo} {...props} maxLength={max} onChange={(e) => cambiarTexto(campo, e.target.value)} />
								);
							})}
						</fieldset>
					))}
				</div>
			</BloquePanel>
			<BloquePanel plegable
				titulo="Platillos de la página"
				descripcion="Elige los platillos en el orden en que quieres verlos; al llenar un lugar aparece otro (hasta 12 y 9). Si en una sección no eliges ninguno, la página los elige sola (con foto, uno por categoría). Si son más de los que caben, se recorren con flechas. Cada platillo lleva a su ficha, donde se pide a domicilio o en mesa."
			>
				{carta.estado === "error" ? (
					<p role="alert" className="m-0 text-error">
						No pudimos traer la carta para elegir platillos. Recarga la página para intentarlo de nuevo.
					</p>
				) : (
					(
						[
							["menu", "Platos de la casa"],
							["galeria", "Galería de «Nosotros»"],
						] as const
					).map(([seccion, nombre]) => (
						<fieldset key={seccion} className="m-0 flex flex-col gap-(--espacio-sm) border-0 p-0">
							<legend className="mb-(--espacio-sm) font-semibold">
								{nombre}{" "}
								<span className="font-normal text-texto-secundario">
									{(() => {
										const n = (f.landing?.[seccion] ?? []).filter((id) => id > 0).length;
										return n === 0 ? "· elegidos por la página" : `· ${n} de ${MAX_LUGARES[seccion]}`;
									})()}
								</span>
							</legend>
							<div className="grid grid-cols-1 gap-(--espacio-md) @lg:grid-cols-2">
								{lugares(f.landing?.[seccion], seccion).map((id, i) => (
									<Selector
										key={i}
										etiqueta={`${nombre}: lugar ${i + 1}`}
										opciones={opcionesPlato}
										value={String(id)}
										disabled={carta.estado !== "listo"}
										onChange={(e) => elegirPlato(seccion, i, Number(e.target.value))}
									/>
								))}
							</div>
						</fieldset>
					))
				)}
			</BloquePanel>
			<BloquePanel plegable titulo="Contacto">
				<div className="grid grid-cols-1 gap-(--espacio-md) @lg:grid-cols-2">
					<Campo etiqueta="Teléfono" type="tel" value={f.telefono ?? ""} onChange={(e) => setF({ ...f, telefono: e.target.value })} maxLength={20} ayuda="Con lada, p. ej. +52 771 702 8172." />
					<Campo etiqueta="WhatsApp" opcional type="tel" value={f.whatsapp ?? ""} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} maxLength={20} ayuda="El número que atiende WhatsApp." />
					<Campo
						etiqueta="Dirección"
						className="@lg:col-span-2"
						value={f.direccion ?? ""}
						onChange={(e) => setF({ ...f, direccion: e.target.value })}
						maxLength={200}
						autoComplete="off"
						ayuda="En una línea, como se verá en la web: calle y número, colonia, ciudad, estado y C.P."
					/>
				</div>
			</BloquePanel>
			</div>
			<VistaPrevia borrador={borrador} />
			</div>
		</PlantillaPanel>
	);
}
