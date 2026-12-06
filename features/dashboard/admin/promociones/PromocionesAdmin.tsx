"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Boton } from "@/components/ui/Boton";
import { Buscador } from "@/components/ui/Buscador";
import { AreaTexto, Campo, Selector } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { SelectorConOtro } from "@/components/ui/SelectorConOtro";
import { useConfirmacion } from "@/components/ui/DialogoConfirmacion";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Imagen } from "@/components/ui/Imagen";
import { EstadoInsignia, EstadoSelector } from "@/components/ui/EstadoSelector";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import { CategoriasCarta } from "@/features/dashboard/admin/carta/CategoriasCarta";
import { SubidaImagen } from "@/features/dashboard/admin/comun/SubidaImagen";
import { authHeaders } from "@/features/dashboard/admin/utils/menuUtils";
import { GRADIENT_PRESETS, mapPromotionRow, TIPOS_PAQUETE, tipoPaquete, type Promotion, type PromotionRow } from "@/features/shared/data/promotions";
import { formatearDia } from "@/lib/formato/fecha";
import { formatearImporte } from "@/lib/formato/precio";
import { promocionesVigentes } from "@/lib/publico/promociones-vigentes";
import { registrarError } from "@/lib/registro/registrar-error";
import { esquemaPromocion } from "@/lib/validacion/formularios";
import { api } from "@/lib/api";
import { normalizarCarta } from "@/lib/publico/carta";
import { cn } from "@/lib/utils";

/**
 * Promociones en administración (PLAN 5.10). Mismas llamadas (`GET /promociones/admin`, `POST`,
 * `PATCH` y `DELETE /promociones/:id`) con el mismo cuerpo (`toBody`). Lo nuevo:
 * - el diálogo valida con `esquemaPromocion` (paso 3.1): título obligatorio, precios ≥ 0 y la
 *   fecha de inicio no posterior a la de fin, que pide 5.10;
 * - la imagen, con la subida firmada de `SubidaImagen` (D-31): tipo, tamaño y firma de bytes antes de subir;
 * - eliminar pide confirmación del sistema; los errores, notificaciones (antes `alert()`).
 * - el «Tipo» separa los paquetes (cajitas, menús románticos y festejo) de las promociones: fija
 *   su etiqueta, que es lo que los agrupa en la web. Los paquetes no se eliminan, se desactivan.
 *
 * Rediseño (L): replica el sistema de «Carta»: categorías de la carta en vertical a la izquierda
 * (salto a su bloque), un bloque por categoría con la cantidad total junto al nombre y cada promoción
 * como fila/tarjeta con su imagen; las que no tienen categoría van en «Sin categoría». Sin indicadores
 * superiores. La categoría se elige en el diálogo (`categoria_id` en el API).
 *
 * El color sigue en el cuerpo porque es un dato del API; la web pública no lo pinta desde la
 * fase 4, y aquí se elige por nombre, sin muestras. Sin emojis (D-25): el formulario ya no tiene ese
 * campo y el cuerpo no lo envía, así que el API conserva lo que tuviera.
 */

const BASE = process.env.NEXT_PUBLIC_API_URL?.trim();
const API = (BASE && BASE.length > 0 ? BASE : "/api").replace(/\/$/, "");
const importe = (n?: number) => (n === undefined ? "—" : (formatearImporte(n) ?? "—"));
const entero = new Intl.NumberFormat("es-MX");
/** Categoría de la carta (sin platillos: solo para agrupar). */
interface Categoria {
	id: number;
	nombre: string;
}
const SIN_CATEGORIA = "sin-categoria";
const numOpcional = (t: string) => (t.trim() === "" ? undefined : Number(t));

function cuerpo(d: Partial<Promotion>) {
	return {
		titulo: d.title,
		descripcion: d.description,
		badge: d.badge || null,
		color: d.color,
		precio_original: d.originalPrice ?? null,
		precio_descuento: d.discountedPrice ?? null,
		imagen_url: d.imageUrl || null,
		imagen_public_id: d.imagePublicId || null,
		categoria_id: d.categoryId ?? null,
		activa: d.active,
		orden: d.order ?? 0,
		fecha_inicio: d.startDate || null,
		fecha_fin: d.endDate || null,
	};
}

function DialogoPromocion({ promo, etiquetas, categorias, categoriaInicial, disparador, alGuardar }: { promo?: Promotion; etiquetas: string[]; categorias: Categoria[]; categoriaInicial?: number; disparador: ReactNode; alGuardar: (d: Partial<Promotion>) => Promise<boolean> }) {
	const inicial = () => ({
		title: promo?.title ?? "",
		description: promo?.description ?? "",
		badge: promo?.badge ?? "",
		color: promo?.color ?? GRADIENT_PRESETS[0].value,
		originalPrice: promo?.originalPrice === undefined ? "" : String(promo.originalPrice),
		discountedPrice: promo?.discountedPrice === undefined ? "" : String(promo.discountedPrice),
		startDate: promo?.startDate ?? "",
		endDate: promo?.endDate ?? "",
		imageUrl: promo?.imageUrl ?? "",
		imagePublicId: promo?.imagePublicId ?? "",
		categoryId: String(promo?.categoryId ?? categoriaInicial ?? ""),
	});
	const [abierto, setAbierto] = useState(false);
	const [f, setF] = useState(inicial);
	const [errores, setErrores] = useState<Record<string, string>>({});
	const [guardando, setGuardando] = useState(false);
	const id = promo ? `promo-${promo.id}` : "promo-nueva";

	async function guardar() {
		const datos = { ...f, originalPrice: numOpcional(f.originalPrice), discountedPrice: numOpcional(f.discountedPrice) };
		const r = esquemaPromocion.safeParse(datos);
		const e: Record<string, string> = {};
		if (!r.success) for (const i of r.error.issues) e[String(i.path[0])] ??= i.message;
		setErrores(e);
		if (!r.success) return;
		setGuardando(true);
		const ok = await alGuardar({ ...(promo ?? { active: true, order: 0 }), ...r.data, imageUrl: f.imageUrl, imagePublicId: f.imagePublicId, color: f.color, categoryId: f.categoryId ? Number(f.categoryId) : undefined } as Partial<Promotion>);
		setGuardando(false);
		if (ok) setAbierto(false);
	}

	return (
		<Dialogo
			ancho="amplio"
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (a) setF(inicial());
				else setErrores({});
			}}
			cerrable={!guardando}
			disparador={disparador}
			titulo={promo ? `Editar «${promo.title}»` : "Promoción nueva"}
			pie={
				<>
					<Boton variante="secundario" deshabilitado={guardando} onClick={() => setAbierto(false)}>
						Cancelar
					</Boton>
					<Boton type="submit" form={id} cargando={guardando} textoCargando="Guardando…">
						{promo ? "Guardar cambios" : "Crear promoción"}
					</Boton>
				</>
			}
		>
			<form
				id={id}
				noValidate
				className="flex flex-col gap-(--espacio-md)"
				onSubmit={(ev) => {
					ev.preventDefault();
					void guardar();
				}}
			>
				<Campo etiqueta="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} error={errores.title} maxLength={120} autoComplete="off" />
				<AreaTexto etiqueta="Descripción" opcional rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={errores.description} maxLength={300} contador />
				<Selector etiqueta="Categoría" opciones={[{ valor: "", texto: "Sin categoría" }, ...categorias.map((c) => ({ valor: String(c.id), texto: c.nombre }))]} value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} ayuda="Agrupa la promoción con las categorías de la carta." />
				<Selector
					etiqueta="Tipo"
					opciones={[{ valor: "", texto: "Promoción de temporada" }, ...TIPOS_PAQUETE.map((t) => ({ valor: t.tipo, texto: t.opcion }))]}
					value={tipoPaquete(f) ?? ""}
					onChange={(e) => setF({ ...f, badge: TIPOS_PAQUETE.find((t) => t.tipo === e.target.value)?.etiqueta ?? "" })}
					ayuda="Los paquetes salen en su propio bloque de la web y se pueden elegir al reservar."
				/>
				{!tipoPaquete(f) && <SelectorConOtro etiqueta="Etiqueta" opcional vacio="Sin etiqueta" opciones={etiquetas.map((t) => ({ valor: t, texto: t }))} valor={f.badge} alCambiar={(badge) => setF((x) => ({ ...x, badge }))} error={errores.badge} maxLength={30} ayuda="Palabra corta sobre la tarjeta: «Fin de semana»." />}
				<div className="grid grid-cols-1 gap-(--espacio-md) sm:grid-cols-2">
					<Campo etiqueta="Precio normal" opcional type="number" inputMode="decimal" min={0} step="0.01" value={f.originalPrice} onChange={(e) => setF({ ...f, originalPrice: e.target.value })} error={errores.originalPrice} />
					<Campo etiqueta="Precio de la promoción" opcional type="number" inputMode="decimal" min={0} step="0.01" value={f.discountedPrice} onChange={(e) => setF({ ...f, discountedPrice: e.target.value })} error={errores.discountedPrice} />
				</div>
				<div className="grid grid-cols-1 gap-(--espacio-md) sm:grid-cols-2">
					<Campo etiqueta="Desde" opcional type="date" value={f.startDate} max={f.endDate || undefined} onChange={(e) => setF({ ...f, startDate: e.target.value })} error={errores.startDate} />
					<Campo etiqueta="Hasta" opcional type="date" value={f.endDate} min={f.startDate || undefined} onChange={(e) => setF({ ...f, endDate: e.target.value })} error={errores.endDate} />
				</div>
				<SubidaImagen
					destino="promociones"
					valor={{ url: f.imageUrl, publicId: f.imagePublicId }}
					alCambiar={(v) => setF((x) => ({ ...x, imageUrl: v.url, imagePublicId: v.publicId }))}
					textoAlternativo={`Imagen de ${f.title || "la promoción"}`}
				/>
			</form>
		</Dialogo>
	);
}

export function PromocionesAdmin() {
	const [promos, setPromos] = useState<Promotion[]>([]);
	const [estado, setEstado] = useState<"cargando" | "error" | "listo">("cargando");
	const [busqueda, setBusqueda] = useState("");
	const [filtro, setFiltro] = useState("activas");
	const [categorias, setCategorias] = useState<Categoria[]>([]);
	const [categoriasOcultas, setCategoriasOcultas] = useState(false);
	const { notificar } = useNotificaciones();
	const { confirmar, dialogo } = useConfirmacion();

	const cargar = useCallback(async () => {
		setEstado("cargando");
		try {
			const res = await fetch(`${API}/promociones/admin`, { cache: "no-store", headers: authHeaders() });
			if (!res.ok) throw new Error(`promociones/admin respondió ${res.status}`);
			// Las categorías de la carta agrupan las promociones; si no llegan, todas van en «Sin categoría».
			const carta = await api.get<unknown>("/menu/categories/with-products").catch(() => []);
			setCategorias(normalizarCarta(carta).map((c) => ({ id: Number(c.id), nombre: c.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
			const datos: PromotionRow[] = await res.json();
			setPromos((Array.isArray(datos) ? datos : []).map(mapPromotionRow).sort((a, b) => a.order - b.order));
			setEstado("listo");
		} catch (e) {
			registrarError(e, "promociones admin: cargar");
			setEstado("error");
		}
	}, []);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
		void cargar();
	}, [cargar]);

	async function guardar(d: Partial<Promotion>) {
		try {
			const res = await fetch(d.id ? `${API}/promociones/${d.id}` : `${API}/promociones`, {
				cache: "no-store",
				method: d.id ? "PATCH" : "POST",
				headers: { "Content-Type": "application/json", ...authHeaders() },
				body: JSON.stringify(cuerpo(d)),
			});
			if (!res.ok) throw new Error(`promoción respondió ${res.status}`);
			const p = mapPromotionRow((await res.json()) as PromotionRow);
			setPromos((ps) => (d.id ? ps.map((x) => (x.id === p.id ? p : x)) : [...ps, p]));
			notificar({ tono: "exito", titulo: d.id ? "Promoción guardada" : "Promoción creada", descripcion: p.title });
			return true;
		} catch (e) {
			registrarError(e, "promociones admin: guardar");
			notificar({ tono: "error", titulo: "No se pudo guardar la promoción", descripcion: "Vuelve a intentarlo en un momento." });
			return false;
		}
	}

	async function alternar(p: Promotion) {
		const siguiente = !p.active;
		setPromos((ps) => ps.map((x) => (x.id === p.id ? { ...x, active: siguiente } : x)));
		try {
			const res = await fetch(`${API}/promociones/${p.id}`, {
				cache: "no-store",
				method: "PATCH",
				headers: { "Content-Type": "application/json", ...authHeaders() },
				body: JSON.stringify({ activa: siguiente }),
			});
			if (!res.ok) throw new Error(`activar respondió ${res.status}`);
		} catch (e) {
			registrarError(e, "promociones admin: activar");
			setPromos((ps) => ps.map((x) => (x.id === p.id ? { ...x, active: !siguiente } : x)));
			notificar({ tono: "error", titulo: "No se pudo cambiar el estado", descripcion: p.title });
		}
	}

	async function eliminar(p: Promotion) {
		const ok = await confirmar({
			titulo: `¿Eliminar «${p.title}»?`,
			descripcion: "Deja de verse en la web y en este panel. No se puede deshacer.",
			textoConfirmar: "Eliminar promoción",
			destructiva: true,
		});
		if (!ok) return;
		const antes = promos;
		setPromos((ps) => ps.filter((x) => x.id !== p.id));
		try {
			const res = await fetch(`${API}/promociones/${p.id}`, { cache: "no-store", method: "DELETE", headers: authHeaders() });
			if (!res.ok) throw new Error(`eliminar respondió ${res.status}`);
			notificar({ tono: "exito", titulo: "Promoción eliminada", descripcion: p.title });
		} catch (e) {
			registrarError(e, "promociones admin: eliminar");
			setPromos(antes);
			notificar({ tono: "error", titulo: "No se pudo eliminar la promoción", descripcion: "Vuelve a intentarlo en un momento." });
		}
	}

	// Etiquetas ya guardadas; las de paquete se eligen en «Tipo».
	const etiquetas = [...new Set(promos.flatMap((p) => (p.badge && !tipoPaquete(p) ? [p.badge] : [])))].sort((a, b) => a.localeCompare(b, "es"));
	const vigentes = useMemo(() => new Set(promocionesVigentes(promos).map((p) => p.id)), [promos]);
	const filtradas = useMemo(() => {
		const q = busqueda.trim().toLowerCase();
		return promos.filter(
			(p) =>
				(!q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
				(filtro === "todas" || (filtro === "activas" ? p.active : filtro === "inactivas" ? !p.active : vigentes.has(p.id))),
		);
	}, [promos, busqueda, filtro, vigentes]);

	const columnas: ColumnaTabla<Promotion>[] = [
		{
			clave: "promocion",
			titulo: "Promoción",
			principal: true,
			celda: (p) => (
				<span className="flex items-center gap-3">
					<span className="relative aspect-square w-12 shrink-0 overflow-hidden rounded-control border border-borde-sutil bg-superficie-cafe">
						<Imagen src={p.imageUrl || null} decorativa fill sizes="3rem" className="object-cover" />
					</span>
					<span className="flex min-w-0 flex-col gap-0.5">
						<span>{p.title}</span>
						{p.badge && <span className="text-(length:--texto-pequeno) font-normal text-texto-secundario">{TIPOS_PAQUETE.find((t) => t.tipo === tipoPaquete(p))?.grupo ?? p.badge}</span>}
						{p.description && <span className="text-(length:--texto-pequeno) font-normal text-texto-secundario">{p.description}</span>}
					</span>
				</span>
			),
		},
		{
			clave: "precio",
			titulo: "Precio",
			numerica: true,
			celda: (p) =>
				p.discountedPrice === undefined ? (
					"—"
				) : (
					<span className="flex flex-col items-end">
						<span>{importe(p.discountedPrice)}</span>
						{p.originalPrice !== undefined && (
							<span className="text-(length:--texto-pequeno) text-texto-secundario line-through">
								<span className="solo-lectores">Antes </span>
								{importe(p.originalPrice)}
							</span>
						)}
					</span>
				),
		},
		{
			clave: "vigencia",
			titulo: "Vigencia",
			celda: (p) =>
				p.startDate || p.endDate ? (
					`${p.startDate ? formatearDia(p.startDate) : "Ya"} – ${p.endDate ? formatearDia(p.endDate) : "sin fin"}`
				) : (
					"Sin fechas"
				),
		},
		{
			clave: "estado",
			titulo: "Estado",
			celda: (p) => (
				<span className="flex flex-wrap items-center gap-1.5">
					<EstadoSelector
						valor={p.active ? "activo" : "inactivo"}
						opciones={["activo", "inactivo"]}
						objeto={`la promoción «${p.title}»`}
						aviso={(s) => (s === "activo" ? "Se mostrará en la web mientras esté dentro de sus fechas." : "Dejará de mostrarse en la web.")}
						alCambiar={() => alternar(p)}
					/>
					{p.active && !vigentes.has(p.id) && <EstadoInsignia estado="fuera_de_fechas" />}
				</span>
			),
		},
	];

	// Un grupo por categoría de la carta que tenga promociones y, al final, «Sin categoría».
	const grupos = useMemo(() => {
		const conocidas = new Set(categorias.map((c) => c.id));
		const todos = [
			...categorias.map((c) => ({ id: String(c.id), nombre: c.nombre, categoria: c.id as number | undefined, promos: promos.filter((p) => p.categoryId === c.id) })),
			{ id: SIN_CATEGORIA, nombre: "Sin categoría", categoria: undefined, promos: promos.filter((p) => p.categoryId === undefined || !conocidas.has(p.categoryId)) },
		];
		return todos.filter((g) => g.promos.length > 0);
	}, [categorias, promos]);

	const sinResultados = estado === "listo" && grupos.every((g) => g.promos.filter((p) => filtradas.includes(p)).length === 0);
	const acciones = (p: Promotion) => (
		<>
			<DialogoPromocion
				etiquetas={etiquetas}
				categorias={categorias}
				promo={p}
				alGuardar={guardar}
				disparador={
					<Boton variante="secundario" tamano="compacto" soloIcono icono={<Pencil />} title="Editar">
						{`Editar ${p.title}`}
					</Boton>
				}
			/>
			{!tipoPaquete(p) && (
				<Boton variante="secundario" tamano="compacto" soloIcono icono={<Trash2 />} title="Eliminar" onClick={() => eliminar(p)}>
					{`Eliminar ${p.title}`}
				</Boton>
			)}
		</>
	);

	return (
		<PlantillaPanel
			titulo="Promociones"
			descripcion="Las promociones y los paquetes que se ven en la web, con su precio y sus fechas."
			acciones={<DialogoPromocion etiquetas={etiquetas} categorias={categorias} alGuardar={guardar} disparador={<Boton icono={<Plus />}>Promoción nueva</Boton>} />}
			barra={
				<div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
					<Buscador etiqueta="Buscar promoción" valor={busqueda} alCambiar={setBusqueda} marcador="Título o descripción" />
					<Selector
						etiqueta="Mostrar"
						opciones={[
							{ valor: "todas", texto: "Todas" },
							{ valor: "web", texto: "En la web" },
							{ valor: "activas", texto: "Activas" },
							{ valor: "inactivas", texto: "Inactivas" },
						]}
						value={filtro}
						onChange={(e) => setFiltro(e.target.value)}
					/>
				</div>
			}
		>
			{estado === "error" && <EstadoError titulo="No pudimos traer las promociones" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} />}
			{estado === "listo" && promos.length === 0 && <EstadoVacio icono={<Tag />} titulo="Todavía no hay promociones" descripcion="Crea la primera para que aparezca en la web." />}
			{estado === "listo" && promos.length > 0 && sinResultados && <EstadoVacio icono={<Tag />} titulo="No hay promociones con esos datos" descripcion="Prueba con otra búsqueda o con otro filtro." />}

			{/* Categorías en vertical a la izquierda (desde 1024 px) y, a su lado, un bloque por categoría. */}
			{grupos.length > 0 && (
				<div className={cn("flex flex-col gap-(--espacio-lg)", !categoriasOcultas && "lg:flex-row lg:items-start lg:gap-(--espacio-xl)")}>
					<CategoriasCarta categorias={grupos.map((g) => ({ id: g.id, nombre: g.nombre, total: g.promos.length }))} fotos={null} ocultas={categoriasOcultas} alAlternar={() => setCategoriasOcultas((o) => !o)} />
					<div className="flex min-w-0 flex-1 flex-col gap-(--espacio-xl)">
						{grupos.map((g) => {
							const filas = g.promos.filter((p) => filtradas.includes(p));
							if (filas.length === 0 && (busqueda || filtro !== "todas")) return null;
							return (
								<div key={g.id} id={`categoria-${g.id}`} className="scroll-mt-[calc(var(--alto-cabecera)+var(--espacio-md))]">
									<BloquePanel
										titulo={`${g.nombre} · ${entero.format(g.promos.length)}`}
										descripcion={`En la web: ${entero.format(g.promos.filter((p) => vigentes.has(p.id)).length)} de ${entero.format(g.promos.length)}`}
										acciones={
											<DialogoPromocion
												etiquetas={etiquetas}
												categorias={categorias}
												categoriaInicial={g.categoria}
												alGuardar={guardar}
												disparador={
													<Boton variante="secundario" tamano="compacto" icono={<Plus />}>
														{`Añadir a ${g.nombre}`}
													</Boton>
												}
											/>
										}
									>
										<Tabla
											leyenda={`Promociones de ${g.nombre}`}
											tablaDesde="contenedor"
											columnas={columnas}
											filas={filas}
											claveFila={(p) => p.id}
											tituloAcciones="Acciones"
											acciones={acciones}
											vacio={<EstadoVacio icono={<Tag />} titulo="Nada que mostrar" descripcion="Prueba con otro filtro." />}
										/>
									</BloquePanel>
								</div>
							);
						})}
					</div>
				</div>
			)}
			{estado === "cargando" && promos.length === 0 && <p className="m-0 text-texto-secundario">Cargando las promociones…</p>}
			{dialogo}
		</PlantillaPanel>
	);
}
