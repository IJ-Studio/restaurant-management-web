"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { History, PlusCircle, Users } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { REJILLA_INDICADORES } from "@/components/paneles/rejilla";
import { Boton } from "@/components/ui/Boton";
import { AreaTexto, Campo, Selector } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { DialogoMotivo } from "@/components/ui/DialogoMotivo";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { EstadoInsignia } from "@/components/ui/EstadoSelector";
import { Indicador } from "@/components/ui/Indicador";
import { Insignia } from "@/components/ui/Insignia";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import type { Calculo } from "@/components/ui/VerCalculo";
import { api } from "@/lib/api";
import { nombrePropio, primeraMayuscula } from "@/lib/formato/caja";
import { formatearImporte } from "@/lib/formato/precio";
import { registrarError } from "@/lib/registro/registrar-error";

/**
 * Sumas y restas a la nómina (Prioridad 3.1): neto del periodo con su cálculo, acción rápida para
 * sumar o restar con justificación obligatoria e historial auditable. El historial no se edita ni
 * se borra: «Corregir» registra el movimiento inverso. Solo controla la nómina; no paga.
 */
interface Resumen {
	empleadoId: string;
	nombre: string | null;
	puesto: string | null;
	base: number;
	sumas: number;
	restas: number;
	neto: number;
	calculo: Calculo;
}
interface Movimiento {
	id: number;
	empleado: string | null;
	tipo: "suma" | "resta";
	concepto: string;
	monto: number;
	periodoInicio: string;
	periodoFin: string;
	fecha: string;
	justificacion: string;
	autor: string;
	corrigeId: number | null;
	corregidoPor: number | null;
}

export const CONCEPTOS: Record<string, string> = {
	bono: "Bono",
	horas_extra: "Horas extra",
	propina: "Propina",
	reembolso: "Reembolso",
	objeto_roto: "Objeto roto",
	danio: "Daño",
	reparacion: "Reparación",
	consumo: "Consumo",
	anticipo: "Anticipo",
	faltante_caja: "Faltante de caja",
	otro: "Otro",
	correccion: "Corrección",
};
const importe = (n: number) => formatearImporte(n) ?? "—";
const isoDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Semana actual, de lunes a domingo. */
export function semanaActual(hoy = new Date()) {
	const lunes = new Date(hoy);
	lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
	const domingo = new Date(lunes);
	domingo.setDate(lunes.getDate() + 6);
	return { desde: isoDia(lunes), hasta: isoDia(domingo) };
}

export function DialogoMovimiento({ persona, periodo, alGuardar }: { persona: { empleadoId: string; nombre: string | null }; periodo: Periodo; alGuardar: () => void }) {
	const [abierto, setAbierto] = useState(false);
	const [f, setF] = useState({ tipo: "resta", concepto: "objeto_roto", monto: "", justificacion: "" });
	const [errores, setErrores] = useState<Record<string, string>>({});
	const [guardando, setGuardando] = useState(false);
	const { notificar } = useNotificaciones();
	const nombre = nombrePropio(persona.nombre ?? "");

	async function guardar() {
		const e: Record<string, string> = {};
		const monto = Number(f.monto);
		if (!(monto > 0)) e.monto = "Escribe un monto mayor que cero.";
		if (f.justificacion.trim().length < 5) e.justificacion = "Explica el motivo (al menos 5 letras).";
		setErrores(e);
		if (Object.keys(e).length) return;
		setGuardando(true);
		try {
			await api.post("/payroll/movimientos", {
				empleadoId: persona.empleadoId,
				tipo: f.tipo,
				concepto: f.concepto,
				monto,
				periodoInicio: periodo.desde,
				periodoFin: periodo.hasta,
				justificacion: f.justificacion.trim(),
			});
			notificar({ tono: "exito", titulo: f.tipo === "suma" ? "Suma registrada" : "Resta registrada", descripcion: `${nombre}: ${importe(monto)}` });
			setAbierto(false);
			alGuardar();
		} catch (error) {
			registrarError(error, "nómina: movimiento");
			notificar({ tono: "error", titulo: "No se pudo registrar", descripcion: "Vuelve a intentarlo en un momento." });
		} finally {
			setGuardando(false);
		}
	}

	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (a) {
					setF({ tipo: "resta", concepto: "objeto_roto", monto: "", justificacion: "" });
					setErrores({});
				}
			}}
			cerrable={!guardando}
			disparador={
				<Boton variante="secundario" tamano="compacto" icono={<PlusCircle />} aria-label={`Sumar o restar a ${nombre}`}>
					Sumar o restar
				</Boton>
			}
			titulo={`Sumar o restar a ${nombre}`}
			descripcion={`Periodo del ${periodo.desde} al ${periodo.hasta}. Queda en el historial; no se paga nada.`}
			pie={
				<>
					<Boton variante="secundario" deshabilitado={guardando} onClick={() => setAbierto(false)}>
						Cancelar
					</Boton>
					<Boton type="submit" form="movimiento-nomina" cargando={guardando} textoCargando="Guardando…">
						Registrar
					</Boton>
				</>
			}
		>
			<form
				id="movimiento-nomina"
				noValidate
				className="flex flex-col gap-(--espacio-md)"
				onSubmit={(ev) => {
					ev.preventDefault();
					void guardar();
				}}
			>
				<div className="grid grid-cols-1 gap-(--espacio-md) sm:grid-cols-2">
					<Selector
						etiqueta="Tipo"
						opciones={[
							{ valor: "resta", texto: "Restar" },
							{ valor: "suma", texto: "Sumar" },
						]}
						value={f.tipo}
						onChange={(e) => setF({ ...f, tipo: e.target.value })}
					/>
					<Selector
						etiqueta="Concepto"
						opciones={Object.entries(CONCEPTOS)
							.filter(([valor]) => valor !== "correccion")
							.map(([valor, texto]) => ({ valor, texto }))}
						value={f.concepto}
						onChange={(e) => setF({ ...f, concepto: e.target.value })}
					/>
				</div>
				<Campo etiqueta="Monto" type="number" inputMode="decimal" min={0} step="0.01" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} error={errores.monto} />
				<AreaTexto etiqueta="Justificación" value={f.justificacion} onChange={(e) => setF({ ...f, justificacion: e.target.value })} error={errores.justificacion} maxLength={500} ayuda="Qué pasó y por qué se suma o se resta." />
			</form>
		</Dialogo>
	);
}

export interface Periodo {
	desde: string;
	hasta: string;
}
export type Frecuencia = "semanal" | "quincenal" | "mensual";
const FRECUENCIAS: { valor: Frecuencia; texto: string }[] = [
	{ valor: "semanal", texto: "Semanal" },
	{ valor: "quincenal", texto: "Quincenal" },
	{ valor: "mensual", texto: "Mensual" },
];

/** El periodo de pago en curso según la frecuencia: semana (lun-dom), quincena (1-15 o 16-fin) o mes. */
export function periodoDe(frecuencia: Frecuencia, hoy = new Date()): Periodo {
	if (frecuencia === "semanal") return semanaActual(hoy);
	const a = hoy.getFullYear();
	const m = hoy.getMonth();
	if (frecuencia === "mensual") return { desde: isoDia(new Date(a, m, 1)), hasta: isoDia(new Date(a, m + 1, 0)) };
	return hoy.getDate() <= 15 ? { desde: isoDia(new Date(a, m, 1)), hasta: isoDia(new Date(a, m, 15)) } : { desde: isoDia(new Date(a, m, 16)), hasta: isoDia(new Date(a, m + 1, 0)) };
}

interface Configuracion {
	frecuenciaPago: Frecuencia;
	propinaRetenidaPct: number;
}
interface PropinasEmpleado {
	userId: number;
	nombre: string;
	ordenes: number;
	propinas: string;
	retenida: string;
	neta: string;
}
interface Propinas {
	propinaRetenidaPct: number;
	empleados: PropinasEmpleado[];
	totales: { ordenes: number; propinas: string; retenida: string; neta: string };
}
const entero = new Intl.NumberFormat("es-MX");

/**
 * Bloque superior de la nómina: el periodo (frecuencia de pago y fechas), cuántas personas tuvieron
 * sumas o restas y de cuánto, las propinas de cada empleado y el % de propina que retiene el
 * restaurante (uno solo para todos). `version` sube cuando se registra un movimiento para recargar.
 */
export function ResumenPeriodo({ periodo, alCambiarPeriodo, version }: { periodo: Periodo; alCambiarPeriodo: (p: Periodo) => void; version: number }) {
	const [config, setConfig] = useState<Configuracion | null>(null);
	const [pct, setPct] = useState("0");
	const [errorPct, setErrorPct] = useState<string | undefined>();
	const [resumen, setResumen] = useState<Resumen[]>([]);
	const [propinas, setPropinas] = useState<Propinas | null>(null);
	const [estado, setEstado] = useState<"cargando" | "error" | "listo">("cargando");
	const { notificar } = useNotificaciones();
	const primera = useRef(true);

	const cargar = useCallback(async () => {
		setEstado("cargando");
		try {
			const q = `desde=${periodo.desde}&hasta=${periodo.hasta}`;
			const [c, r, p] = await Promise.all([api.get<Configuracion>("/payroll/configuracion"), api.get<Resumen[]>(`/payroll/movimientos/resumen?${q}`), api.get<Propinas>(`/payroll/propinas?${q}`)]);
			setConfig(c);
			setPct(String(c.propinaRetenidaPct));
			// La primera vez, el periodo es el de la frecuencia de pago configurada.
			if (primera.current) {
				primera.current = false;
				const esperado = periodoDe(c.frecuenciaPago);
				if (esperado.desde !== periodo.desde || esperado.hasta !== periodo.hasta) alCambiarPeriodo(esperado);
			}
			setResumen(Array.isArray(r) ? r : []);
			setPropinas(p);
			setEstado("listo");
		} catch (e) {
			registrarError(e, "nómina: periodo y propinas");
			setEstado("error");
		}
	}, [periodo, alCambiarPeriodo]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial, al cambiar el periodo y al registrar un movimiento
		void cargar();
	}, [cargar, version]);

	async function actualizar(cambios: Partial<Configuracion>) {
		try {
			const c = await api.patch<Configuracion>("/payroll/configuracion", cambios);
			setConfig(c);
			setPct(String(c.propinaRetenidaPct));
			notificar({ tono: "exito", titulo: "Configuración guardada" });
			return c;
		} catch (e) {
			registrarError(e, "nómina: configuración");
			notificar({ tono: "error", titulo: "No se pudo guardar", descripcion: "Vuelve a intentarlo en un momento." });
			return null;
		}
	}

	async function cambiarFrecuencia(valor: string) {
		const c = await actualizar({ frecuenciaPago: valor as Frecuencia });
		if (c) alCambiarPeriodo(periodoDe(c.frecuenciaPago));
	}

	async function guardarPct() {
		const n = Number(pct);
		if (pct.trim() === "" || !(n >= 0 && n <= 100)) return setErrorPct("Escribe un porcentaje de 0 a 100.");
		setErrorPct(undefined);
		if (await actualizar({ propinaRetenidaPct: Math.round(n * 100) / 100 })) void cargar();
	}

	const conMovimientos = resumen.filter((p) => p.sumas > 0 || p.restas > 0);
	const sumado = conMovimientos.reduce((a, p) => a + p.sumas, 0);
	const restado = conMovimientos.reduce((a, p) => a + p.restas, 0);
	const indicador = { estado, alReintentar: cargar } as const;
	const error = estado === "error" ? <EstadoError titulo="No pudimos traer el periodo" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} /> : undefined;

	const columnasMov: ColumnaTabla<Resumen>[] = [
		{ clave: "nombre", titulo: "Persona", principal: true, celda: (p) => nombrePropio(p.nombre ?? "") },
		{ clave: "sumas", titulo: "Sumas", numerica: true, celda: (p) => importe(p.sumas) },
		{ clave: "restas", titulo: "Restas", numerica: true, celda: (p) => importe(p.restas) },
		{ clave: "neto", titulo: "Neto", numerica: true, celda: (p) => <span className="font-semibold">{importe(p.neto)}</span> },
	];
	const columnasPropinas: ColumnaTabla<PropinasEmpleado>[] = [
		{ clave: "nombre", titulo: "Persona", principal: true, celda: (p) => nombrePropio(p.nombre) },
		{ clave: "ordenes", titulo: "Órdenes", numerica: true, celda: (p) => entero.format(p.ordenes) },
		{ clave: "propinas", titulo: "Propinas", numerica: true, celda: (p) => importe(Number(p.propinas)) },
		{ clave: "retenida", titulo: "Retenida", numerica: true, celda: (p) => importe(Number(p.retenida)) },
		{ clave: "neta", titulo: "Para la persona", numerica: true, celda: (p) => <span className="font-semibold">{importe(Number(p.neta))}</span> },
	];

	return (
		<BloquePanel titulo="Periodo y propinas" descripcion="Sumas, restas y propinas del periodo de pago.">
			<div className="flex flex-col gap-(--espacio-lg)">
				<div className="flex flex-wrap items-end gap-3">
					<Selector etiqueta="Frecuencia de pago" opciones={FRECUENCIAS} value={config?.frecuenciaPago ?? "quincenal"} onChange={(e) => void cambiarFrecuencia(e.target.value)} />
					<Campo etiqueta="Desde" type="date" value={periodo.desde} onChange={(e) => e.target.value && alCambiarPeriodo({ ...periodo, desde: e.target.value })} />
					<Campo etiqueta="Hasta" type="date" value={periodo.hasta} onChange={(e) => e.target.value && alCambiarPeriodo({ ...periodo, hasta: e.target.value })} />
					<Campo etiqueta="Propina retenida (%)" type="number" inputMode="decimal" min={0} max={100} step="0.01" value={pct} onChange={(e) => setPct(e.target.value)} error={errorPct} className="w-44" ayuda="Para todo el personal con propina." />
					<Boton variante="secundario" onClick={() => void guardarPct()}>
						Guardar porcentaje
					</Boton>
				</div>

				<div className={REJILLA_INDICADORES}>
					<Indicador {...indicador} rotulo="Con movimientos" valor={entero.format(conMovimientos.length)} detalle="Personas con sumas o restas en el periodo" />
					<Indicador {...indicador} rotulo="Sumado" valor={importe(sumado)} />
					<Indicador {...indicador} rotulo="Restado" valor={importe(restado)} />
					<Indicador {...indicador} rotulo="Propinas retenidas" valor={importe(Number(propinas?.totales.retenida ?? 0))} detalle={`${entero.format(config?.propinaRetenidaPct ?? 0)} % para el restaurante`} />
				</div>

				<Tabla
					tablaDesde="contenedor-amplio"
					leyenda="Sumas y restas por persona"
					columnas={columnasMov}
					filas={conMovimientos}
					claveFila={(p) => p.empleadoId}
					estado={estado === "cargando" ? "cargando" : "listo"}
					error={error}
					vacio={<EstadoVacio icono={<Users />} titulo="Sin sumas ni restas" descripcion="Nadie tiene movimientos en este periodo." />}
				/>
				<Tabla
					tablaDesde="contenedor-amplio"
					leyenda="Propinas por empleado"
					columnas={columnasPropinas}
					filas={propinas?.empleados ?? []}
					claveFila={(p) => p.userId}
					estado={estado === "cargando" ? "cargando" : "listo"}
					error={error}
					vacio={<EstadoVacio icono={<Users />} titulo="Sin propinas en el periodo" descripcion="Las órdenes cobradas con propina aparecerán aquí, por quien las atendió." />}
				/>
			</div>
		</BloquePanel>
	);
}

/** Historial de sumas y restas del periodo (plegable). Corregir registra el movimiento inverso; no borra nada. */
export function HistorialNomina({ periodo, version, alCambiar }: { periodo: Periodo; version: number; alCambiar: () => void }) {
	const [historial, setHistorial] = useState<Movimiento[]>([]);
	const [estado, setEstado] = useState<"cargando" | "error" | "listo">("cargando");
	const [corrigiendo, setCorrigiendo] = useState<Movimiento | null>(null);
	const { notificar } = useNotificaciones();

	const cargar = useCallback(async () => {
		setEstado("cargando");
		try {
			const h = await api.get<{ movimientos: Movimiento[] }>(`/payroll/movimientos?desde=${periodo.desde}&hasta=${periodo.hasta}`);
			setHistorial(h?.movimientos ?? []);
			setEstado("listo");
		} catch (e) {
			registrarError(e, "nómina: historial");
			setEstado("error");
		}
	}, [periodo]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial, al cambiar el periodo y al registrar un movimiento
		void cargar();
	}, [cargar, version]);

	async function corregir(justificacion: string) {
		if (!corrigiendo) return false;
		try {
			await api.post(`/payroll/movimientos/${corrigiendo.id}/corregir`, { justificacion });
			notificar({ tono: "exito", titulo: "Corrección registrada", descripcion: "Se añadió el movimiento inverso al historial." });
			alCambiar();
			return true;
		} catch (e) {
			registrarError(e, "nómina: corregir");
			notificar({ tono: "error", titulo: "No se pudo corregir", descripcion: "Puede que ya estuviera corregido." });
			return false;
		}
	}

	const columnas: ColumnaTabla<Movimiento>[] = [
		{ clave: "fecha", titulo: "Fecha", celda: (m) => <span className="cifras-consola">{m.fecha}</span> },
		{ clave: "persona", titulo: "Persona", principal: true, celda: (m) => nombrePropio(m.empleado ?? "") },
		{
			clave: "movimiento",
			titulo: "Movimiento",
			celda: (m) => (
				<span className="flex flex-col gap-0.5">
					<span>{`${m.tipo === "suma" ? "Suma" : "Resta"} · ${CONCEPTOS[m.concepto] ?? m.concepto}`}</span>
					<span className="text-(length:--texto-pequeno) text-texto-secundario">{primeraMayuscula(m.justificacion)}</span>
				</span>
			),
		},
		{ clave: "monto", titulo: "Monto", numerica: true, celda: (m) => `${m.tipo === "resta" ? "−" : "+"}${importe(m.monto)}` },
		{ clave: "autor", titulo: "Registró", celda: (m) => nombrePropio(m.autor) },
		{
			clave: "estado",
			titulo: "Estado",
			celda: (m) => (m.corrigeId ? <Insignia tono="info">{`Corrige #${m.corrigeId}`}</Insignia> : <EstadoInsignia estado={m.corregidoPor ? "corregido" : "vigente"} />),
		},
	];

	return (
		<>
			<BloquePanel plegable titulo="Historial del periodo">
				<Tabla
					tablaDesde="contenedor-amplio"
					leyenda="Historial de sumas y restas"
					columnas={columnas}
					filas={historial}
					claveFila={(m) => m.id}
					estado={estado === "cargando" ? "cargando" : "listo"}
					error={estado === "error" ? <EstadoError titulo="No pudimos traer el historial" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} /> : undefined}
					tituloAcciones="Acción"
					acciones={(m) =>
						!m.corrigeId && !m.corregidoPor ? (
							<Boton variante="fantasma" tamano="compacto" onClick={() => setCorrigiendo(m)} aria-label={`Corregir el movimiento ${m.id}`}>
								Corregir
							</Boton>
						) : null
					}
					vacio={<EstadoVacio icono={<History />} titulo="Sin movimientos en el periodo" descripcion="Las sumas y restas que registres aparecerán aquí." />}
				/>
			</BloquePanel>
			<DialogoMotivo
				abierto={corrigiendo !== null}
				alCambiarAbierto={(a) => !a && setCorrigiendo(null)}
				titulo="Corregir un movimiento"
				descripcion="No se borra: se registra el movimiento inverso y los dos quedan en el historial."
				etiqueta="¿Por qué se corrige?"
				textoConfirmar="Registrar corrección"
				alConfirmar={corregir}
			/>
		</>
	);
}
