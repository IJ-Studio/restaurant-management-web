"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Mail, Phone } from "lucide-react";
import { IconoWhatsApp } from "@/components/ui/iconos";
import { CargadorMarca } from "@/components/marca/CargadorMarca";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Boton } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { enlaceWhatsApp } from "@/lib/contacto/whatsapp";
import { Buscador } from "@/components/ui/Buscador";
import { Campo } from "@/components/ui/Campo";
import { BotonDesplegarTodo, ListaDesplegable, useDesplegables } from "@/components/ui/ListaDesplegable";
import { EstadoSelector } from "@/components/ui/EstadoSelector";
import type { ClaveEstado } from "@/components/ui/estados";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Insignia, type TonoInsignia } from "@/components/ui/Insignia";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { getNoShowEstado, getNoShowRisk, getReservations, updateReservation } from "@/features/reservations/services/reservations.service";
import { primeraMayuscula } from "@/lib/formato/caja";
import { tokenSesion } from "@/lib/paneles/api-panel";
import { formatearImporte } from "@/lib/formato/precio";
import { registrarError } from "@/lib/registro/registrar-error";
import { mensajeDeError } from "@/lib/api";
import { estadosSiguientes } from "@/lib/reservas/estados";

/**
 * Reservas en administración (PLAN 5.11). Mismos servicios (`getReservations` con sus filtros,
 * `updateReservation({ estatus })`, `getNoShowRisk` para cada confirmada) y la misma comprobación
 * de token en el cliente. Cambia la forma: indicadores, filtros del catálogo, `Tabla` que pasa a
 * tarjetas (el patrón de reservas que cita DESIGN.md), el cambio de estado en un diálogo con su
 * confirmación (antes, un `<select>` dentro de la fila que guardaba al instante) y el riesgo con
 * texto. Sin `alert()`.
 *
 * Rediseño (J): por defecto solo las reservas de hoy, con un periodo para consultar todo el histórico;
 * sin indicadores superiores (solo «Completadas de hoy», compacto); tres columnas (Pendientes por
 * confirmar, Confirmadas, Canceladas con las ausencias) con la cantidad de hoy junto al título; y cada
 * reserva es un desplegable: cerrada muestra nombre, fecha y hora, y estado.
 */

interface Reserva {
	id: string;
	clienteNombre?: string;
	clienteEmail?: string;
	clienteTelefono?: string;
	fechaHora: string;
	numComensales?: number;
	mesaNumero?: string | number;
	canal?: string;
	ocasion?: string;
	peticionesEspeciales?: string;
	depositoPagado?: number | string | null;
	estatus: string;
	motivoCancelacion?: string | null;
}
type Riesgo = { probabilidad: number; clasificacion: "Alto" | "Medio" | "Bajo" } | "cargando" | "error";

const ESTADOS: { valor: string; texto: string; tono: TonoInsignia }[] = [
	{ valor: "pendiente", texto: "Pendiente", tono: "aviso" },
	{ valor: "confirmada", texto: "Confirmada", tono: "exito" },
	{ valor: "completada", texto: "Completada", tono: "neutro" },
	{ valor: "cancelada", texto: "Cancelada", tono: "error" },
	{ valor: "no_show", texto: "No se presentó", tono: "error" },
];
const estado = (v: string) => ESTADOS.find((e) => e.valor === v) ?? { valor: v, texto: v, tono: "neutro" as const };
const RIESGO: Record<"Alto" | "Medio" | "Bajo", TonoInsignia> = { Alto: "error", Medio: "aviso", Bajo: "exito" };
const entero = new Intl.NumberFormat("es-MX");

/** Las tres columnas: qué estados reúne cada una (las ausencias van con las canceladas). */
const COLUMNAS = [
	{ clave: "pendientes", titulo: "Pendientes por confirmar", estados: ["pendiente"], vacio: "No hay reservas por confirmar." },
	{ clave: "confirmadas", titulo: "Confirmadas", estados: ["confirmada"], vacio: "No hay reservas confirmadas." },
	{ clave: "canceladas", titulo: "Canceladas", estados: ["cancelada", "no_show"], vacio: "No hay reservas canceladas." },
] as const;

/** Fecha local como `AAAA-MM-DD` (la de la computadora, no la UTC). */
const fechaLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hoyLocal = () => fechaLocal(new Date());
/** Inicio y fin del día local en ISO: el API compara contra instantes, no contra días. */
const inicioDia = (dia: string) => new Date(`${dia}T00:00:00`).toISOString();
const finDia = (dia: string) => new Date(`${dia}T23:59:59.999`).toISOString();
const esDeHoy = (iso: string) => fechaLocal(new Date(iso)) === hoyLocal();
const fechaHora = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const escribirFecha = (iso: string) => {
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? "—" : fechaHora.format(d);
};

/** Escribir al cliente por WhatsApp (Prioridad 3.4); sin teléfono válido, desactivado y con el motivo. */
function BotonWhatsApp({ reserva }: { reserva: Reserva }) {
	const nombre = reserva.clienteNombre || "el cliente";
	const enlace = enlaceWhatsApp(reserva.clienteTelefono, `Hola, ${nombre}. Te escribimos de El Quijote por tu reserva del ${escribirFecha(reserva.fechaHora)}.`);
	if (!enlace)
		return (
			<Boton variante="secundario" tamano="compacto" soloIcono icono={<IconoWhatsApp />} deshabilitado>
				{`Sin WhatsApp: no hay un teléfono válido de ${nombre}`}
			</Boton>
		);
	return (
		<BotonEnlace href={enlace} target="_blank" rel="noopener noreferrer" variante="secundario" tamano="compacto" soloIcono icono={<IconoWhatsApp />}>
			{`Escribir a ${nombre} por WhatsApp (se abre en otra pestaña)`}
		</BotonEnlace>
	);
}

/** Llamar al cliente: abre el marcador del teléfono; sin un número válido, desactivado y con el motivo. */
function BotonLlamada({ reserva }: { reserva: Reserva }) {
	const nombre = reserva.clienteNombre || "el cliente";
	const numero = (reserva.clienteTelefono ?? "").replace(/[^\d+]/g, "");
	if (numero.replace(/\D/g, "").length < 7)
		return (
			<Boton variante="secundario" tamano="compacto" soloIcono icono={<Phone />} deshabilitado>
				{`Sin teléfono: no hay un número válido de ${nombre}`}
			</Boton>
		);
	return (
		<BotonEnlace href={`tel:${numero}`} variante="secundario" tamano="compacto" soloIcono icono={<Phone />}>
			{`Llamar a ${nombre}`}
		</BotonEnlace>
	);
}

/** Escribir al cliente por correo (Fase 4.6): abre el programa de correo con asunto y mensaje. */
function BotonCorreo({ reserva }: { reserva: Reserva }) {
	const nombre = reserva.clienteNombre || "el cliente";
	const correo = reserva.clienteEmail?.trim() ?? "";
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
		return (
			<Boton variante="secundario" tamano="compacto" soloIcono icono={<Mail />} deshabilitado>
				{`Sin correo: no hay un correo válido de ${nombre}`}
			</Boton>
		);
	const asunto = `Tu reserva en El Quijote del ${escribirFecha(reserva.fechaHora)}`;
	const cuerpo = `Hola, ${nombre}.\n\nTe escribimos de El Quijote por tu reserva del ${escribirFecha(reserva.fechaHora)}.\n\n`;
	return (
		<BotonEnlace
			href={`mailto:${correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`}
			variante="secundario"
			tamano="compacto"
			soloIcono
			icono={<Mail />}
		>
			{`Escribir a ${nombre} por correo`}
		</BotonEnlace>
	);
}

export function ReservasAdmin() {
	const router = useRouter();
	const [verificada, setVerificada] = useState(false);
	const [reservas, setReservas] = useState<Reserva[]>([]);
	const [carga, setCarga] = useState<"cargando" | "error" | "listo">("cargando");
	// Por defecto, solo hoy; con las fechas vacías se consulta todo el histórico.
	const [filtros, setFiltros] = useState(() => ({ fechaDesde: hoyLocal(), fechaHasta: hoyLocal(), clienteNombre: "" }));
	const [completadasHoy, setCompletadasHoy] = useState<number | null>(null);
	const [riesgos, setRiesgos] = useState<Record<string, Riesgo>>({});
	// La predicción de ausencias puede estar desactivada en el API: entonces no hay riesgo ni peticiones.
	const [prediccion, setPrediccion] = useState(false);
	const { notificar } = useNotificaciones();

	useEffect(() => {
		void getNoShowEstado().then(setPrediccion);
	}, []);

	// Misma comprobación que antes: sin token legible, a iniciar sesión.
	useEffect(() => {
		if (!tokenSesion()) router.push("/login?redirect=/dashboard/admin/reservations");
		// eslint-disable-next-line react-hooks/set-state-in-effect -- se comprueba al montar
		else setVerificada(true);
	}, [router]);

	const cargar = useCallback(async () => {
		setCarga("cargando");
		try {
			const datos = await getReservations({
				fechaDesde: filtros.fechaDesde ? inicioDia(filtros.fechaDesde) : "",
				fechaHasta: filtros.fechaHasta ? finDia(filtros.fechaHasta) : "",
				clienteNombre: filtros.clienteNombre,
			});
			setReservas(Array.isArray(datos) ? datos : []);
			setCarga("listo");
		} catch (e) {
			registrarError(e, "reservas admin: cargar");
			setCarga("error");
		}
		// «Completadas de hoy» no depende del periodo que se consulta.
		try {
			const hoy = hoyLocal();
			const hechas = await getReservations({ fechaDesde: inicioDia(hoy), fechaHasta: finDia(hoy), estatus: "completada" });
			setCompletadasHoy(Array.isArray(hechas) ? hechas.length : null);
		} catch {
			setCompletadasHoy(null);
		}
	}, [filtros]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga al cambiar los filtros
		if (verificada) void cargar();
	}, [verificada, cargar]);

	// Riesgo de no presentarse: solo para las confirmadas, una vez por reserva, como antes.
	useEffect(() => {
		if (!prediccion) return;
		const pendientes = reservas.filter((r) => r.estatus === "confirmada" && !(r.id in riesgos));
		if (pendientes.length === 0) return;
		// eslint-disable-next-line react-hooks/set-state-in-effect -- marca las que se están pidiendo
		setRiesgos((prev) => ({ ...prev, ...Object.fromEntries(pendientes.map((r) => [r.id, "cargando" as const])) }));
		for (const r of pendientes)
			getNoShowRisk(r.id)
				.then((d) => setRiesgos((prev) => ({ ...prev, [r.id]: d })))
				.catch(() => setRiesgos((prev) => ({ ...prev, [r.id]: "error" })));
	}, [reservas, riesgos, prediccion]);

	async function guardarEstado(id: string, estatus: string, motivo?: string) {
		try {
			await updateReservation(id, motivo ? { estatus, motivoCancelacion: motivo } : { estatus });
			notificar({ tono: "exito", titulo: "Estado guardado", descripcion: estado(estatus).texto });
			void cargar();
			return true;
		} catch (e) {
			registrarError(e, "reservas admin: estado");
			// El motivo real (ya cerrada, motivo inválido, sesión caducada) en lugar de un genérico.
			notificar({ tono: "error", titulo: "No se pudo cambiar el estado", descripcion: mensajeDeError(e, "Vuelve a intentarlo en un momento.") });
			return false;
		}
	}

	const hoy = hoyLocal();
	const soloHoy = filtros.fechaDesde === hoy && filtros.fechaHasta === hoy;
	const todoElHistorial = !filtros.fechaDesde && !filtros.fechaHasta;
	const porColumna = useMemo(() => COLUMNAS.map((c) => ({ ...c, items: reservas.filter((r) => (c.estados as readonly string[]).includes(r.estatus)) })), [reservas]);
	// Las completadas solo se listan al consultar otro periodo; hoy basta con su contador.
	const completadas = useMemo(() => (soloHoy ? [] : reservas.filter((r) => r.estatus === "completada")), [reservas, soloHoy]);
	const visibles = useMemo(() => [...porColumna.flatMap((c) => c.items), ...completadas].map((r) => r.id), [porColumna, completadas]);
	const desplegables = useDesplegables(visibles);

	if (!verificada) return <CargadorMarca pagina texto="Preparando las reservas…" />;

	const periodo = soloHoy ? "Solo las reservas de hoy." : todoElHistorial ? "Todo el historial de reservas." : `Del ${filtros.fechaDesde || "inicio"} al ${filtros.fechaHasta || "hoy en adelante"}.`;

	const resumenReserva = (r: Reserva) => (
		<>
			<span className="min-w-0 font-medium [overflow-wrap:anywhere]">{r.clienteNombre || "Sin nombre"}</span>
			<span className="text-texto-secundario">{escribirFecha(r.fechaHora)}</span>
			<Insignia tono={estado(r.estatus).tono}>{estado(r.estatus).texto}</Insignia>
		</>
	);

	const detalleReserva = (r: Reserva) => {
		const partes = [r.ocasion, r.peticionesEspeciales, r.canal ? `Por ${r.canal}` : ""].filter(Boolean);
		const x = riesgos[r.id];
		return (
			<div className="flex flex-col gap-2 text-(length:--texto-pequeno) text-texto-secundario">
				{r.clienteEmail && <span className="[overflow-wrap:anywhere]">{r.clienteEmail}</span>}
				{r.clienteTelefono && <span>{r.clienteTelefono}</span>}
				<span>{`${entero.format(Number(r.numComensales ?? 0))} comensales · ${r.mesaNumero ? `mesa ${r.mesaNumero}` : "sin mesa"}`}</span>
				{partes.map((t) => (
					<span key={t}>{t}</span>
				))}
				{r.depositoPagado != null && <span>{`Depósito: ${formatearImporte(Number(r.depositoPagado)) ?? "—"}`}</span>}
				{r.estatus === "cancelada" && r.motivoCancelacion && <span>{`Motivo: ${primeraMayuscula(r.motivoCancelacion)}`}</span>}
				{prediccion && r.estatus === "confirmada" && x && (
					<span className="flex items-center gap-2">
						Riesgo de no venir:
						{x === "cargando" ? (
							"calculando…"
						) : x === "error" ? (
							"sin dato"
						) : (
							<Insignia tono={RIESGO[x.clasificacion]} className="whitespace-nowrap">
								{`${x.clasificacion} · ${Math.round(x.probabilidad * 100)} %`}
							</Insignia>
						)}
					</span>
				)}
				<span className="flex flex-col items-start gap-1 pt-1">
					<EstadoSelector
						valor={r.estatus as ClaveEstado}
						opciones={[r.estatus as ClaveEstado, ...(estadosSiguientes(r.estatus, r.fechaHora) as ClaveEstado[])]}
						objeto={`la reserva de ${r.clienteNombre || "este cliente"}`}
						exigeMotivo={(sig) => sig === "cancelada"}
						aviso={(sig) => (sig === "cancelada" ? "El motivo lo verá el administrador. No se puede deshacer." : sig === "no_show" || sig === "completada" ? "Es un estado final: ya no se podrá cambiar." : undefined)}
						alCambiar={async (sig, motivo) => {
							if (!(await guardarEstado(r.id, sig, motivo))) throw new Error("estado");
						}}
					/>
				</span>
			</div>
		);
	};

	const accionesReserva = (r: Reserva) => (
		<>
			<BotonWhatsApp reserva={r} />
			<BotonLlamada reserva={r} />
			<BotonCorreo reserva={r} />
		</>
	);

	const lista = (leyenda: string, items: Reserva[]) => (
		<ListaDesplegable leyenda={leyenda} items={items} claveItem={(r) => r.id} resumen={resumenReserva} detalle={detalleReserva} acciones={accionesReserva} abiertos={desplegables.abiertos} alAlternar={desplegables.alternar} />
	);

	return (
		<PlantillaPanel
			titulo="Reservas"
			descripcion="Quién viene, cuándo y con qué mesa."
			barra={
				<div className="flex w-full flex-wrap items-end gap-3">
					<Campo etiqueta="Desde" type="date" value={filtros.fechaDesde} max={filtros.fechaHasta || undefined} onChange={(e) => setFiltros({ ...filtros, fechaDesde: e.target.value })} className="w-44" />
					<Campo etiqueta="Hasta" type="date" value={filtros.fechaHasta} min={filtros.fechaDesde || undefined} onChange={(e) => setFiltros({ ...filtros, fechaHasta: e.target.value })} className="w-44" />
					<Boton variante="secundario" tamano="compacto" onClick={() => setFiltros({ ...filtros, fechaDesde: hoy, fechaHasta: hoy })} deshabilitado={soloHoy}>
						Hoy
					</Boton>
					<Boton variante="secundario" tamano="compacto" onClick={() => setFiltros({ ...filtros, fechaDesde: "", fechaHasta: "" })} deshabilitado={todoElHistorial}>
						Todo el historial
					</Boton>
					<Buscador etiqueta="Buscar por cliente" valor={filtros.clienteNombre} alCambiar={(v) => setFiltros({ ...filtros, clienteNombre: v })} marcador="Nombre del cliente" />
				</div>
			}
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="m-0 flex flex-wrap items-center gap-2 text-(length:--texto-pequeno) text-texto-secundario">
					{periodo}
					<Insignia tono="neutro">{`Completadas de hoy: ${completadasHoy === null ? "—" : entero.format(completadasHoy)}`}</Insignia>
				</p>
				<BotonDesplegarTodo todosAbiertos={desplegables.todosAbiertos} alternarTodos={desplegables.alternarTodos} deshabilitado={visibles.length === 0} />
			</div>

			{carga === "error" ? (
				<EstadoError titulo="No pudimos traer las reservas" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} />
			) : carga === "cargando" && reservas.length === 0 ? (
				<CargadorMarca texto="Cargando las reservas…" />
			) : (
				<div className="grid min-w-0 gap-(--espacio-md) lg:grid-cols-3">
					{porColumna.map((c) => (
						<BloquePanel
							key={c.clave}
							titulo={`${c.titulo} · ${entero.format(c.items.filter((r) => esDeHoy(r.fechaHora)).length)}`}
							descripcion={<span className="text-texto-tenue">La cifra es la de hoy.</span>}
						>
							{c.items.length === 0 ? <EstadoVacio icono={<CalendarDays />} titulo={c.vacio} descripcion="Cambia el periodo o el nombre para ver otras." /> : lista(c.titulo, c.items)}
						</BloquePanel>
					))}
				</div>
			)}

			{completadas.length > 0 && (
				<BloquePanel titulo={`Completadas · ${entero.format(completadas.length)}`} descripcion="Las del periodo consultado.">
					{lista("Completadas", completadas)}
				</BloquePanel>
			)}
		</PlantillaPanel>
	);
}
