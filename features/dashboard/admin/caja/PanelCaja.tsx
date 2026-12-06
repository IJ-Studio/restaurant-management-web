"use client";

import { useState } from "react";
import { Banknote, Receipt } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { INDICADOR_PROTAGONISTA, REJILLA_INDICADORES } from "@/components/paneles/rejilla";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Indicador } from "@/components/ui/Indicador";
import { EstadoInsignia } from "@/components/ui/EstadoSelector";
import { Interruptor } from "@/components/ui/Interruptor";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import { useCarga } from "@/hooks/useCarga";
import { formatearImporte } from "@/lib/formato/precio";
import { pedirPanel } from "@/lib/paneles/api-panel";
import type { Calculo } from "@/components/ui/VerCalculo";

/**
 * Caja y propinas, pantalla propia. Solo datos del API:
 * - `GET /reportes/hoy`: lo cobrado hoy, las propinas, el ticket medio, los comensales y el reparto
 *   por método de pago y por cajero. El API ya hace las cuentas; aquí solo se pintan.
 * - `GET /caja/cortes`: los cortes de caja recientes de todo el personal.
 * - `GET /payroll/propinas`: las propinas de hoy que retiene el restaurante (% global de la nómina).
 * Sustituye a la pantalla de «Finanzas», que trabajaba con datos de ejemplo en memoria.
 */

interface ResumenHoy {
	ventas: { cobrado: number; propinas: number; pagos: number; ordenesPagadas: number; ticketPromedio: number; comensales: number };
	porMetodo: { metodo: string; total: number; pagos: number }[];
	porCajero: { nombre: string; total: number; pagos: number }[];
	/** Desglose de cada cifra (P1.4), del API. */
	calculos?: Partial<Record<"cobrado" | "propinas" | "ticketPromedio" | "comensales", Calculo>>;
}
interface Corte {
	id: number;
	cajero: string | null;
	fechaApertura: string;
	fechaCierre: string | null;
	totalVentas: string | number | null;
	propinas: string | number | null;
	diferencia: string | number | null;
	estatus: string | null;
}

const entero = new Intl.NumberFormat("es-MX");
const importe = (n: unknown) => formatearImporte(Number(n) || 0) ?? "—";
const hora = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });
const fechaHora = (v: string | null) => (v ? hora.format(new Date(v)) : "—");

const columnasMetodo: ColumnaTabla<ResumenHoy["porMetodo"][number]>[] = [
	{ clave: "metodo", titulo: "Método", principal: true, celda: (m) => m.metodo },
	{ clave: "pagos", titulo: "Pagos", numerica: true, celda: (m) => entero.format(m.pagos) },
	{ clave: "total", titulo: "Total", numerica: true, celda: (m) => importe(m.total) },
];
const columnasCajero: ColumnaTabla<ResumenHoy["porCajero"][number]>[] = [
	{ clave: "cajero", titulo: "Cobró", principal: true, celda: (c) => c.nombre },
	{ clave: "pagos", titulo: "Pagos", numerica: true, celda: (c) => entero.format(c.pagos) },
	{ clave: "total", titulo: "Total", numerica: true, celda: (c) => importe(c.total) },
];
const columnasCorte: ColumnaTabla<Corte>[] = [
	{ clave: "cajero", titulo: "Cajero", principal: true, celda: (c) => c.cajero ?? "Sin nombre" },
	{ clave: "apertura", titulo: "Apertura", celda: (c) => fechaHora(c.fechaApertura) },
	{ clave: "cierre", titulo: "Cierre", celda: (c) => fechaHora(c.fechaCierre) },
	{ clave: "ventas", titulo: "Ventas", numerica: true, celda: (c) => importe(c.totalVentas) },
	{ clave: "propinas", titulo: "Propinas", numerica: true, celda: (c) => importe(c.propinas) },
	{ clave: "diferencia", titulo: "Diferencia", numerica: true, celda: (c) => (c.diferencia == null ? "—" : importe(c.diferencia)) },
	{
		clave: "estado",
		titulo: "Estado",
		celda: (c) => <EstadoInsignia estado={c.estatus === "abierto" ? "abierta" : "cerrada"} />,
	},
];

interface PropinasRetenidas {
	propinaRetenidaPct: number;
	totales: { retenida: string };
}
const hoyISO = () => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function Hoy() {
	// Las propinas que se queda el restaurante hoy: el % global retenido sobre las propinas de cada orden cobrada.
	const [retenidas, recargarRetenidas] = useCarga(() => pedirPanel<PropinasRetenidas>(`/payroll/propinas?desde=${hoyISO()}&hasta=${hoyISO()}`), "caja: propinas retenidas");
	const [carga, recargar] = useCarga(() => pedirPanel<ResumenHoy>("/reportes/hoy"), "inicio admin: caja de hoy");
	const v = carga.estado === "listo" ? carga.datos.ventas : null;
	const c = carga.estado === "listo" ? carga.datos.calculos : undefined;
	const desglose = (clave: keyof NonNullable<ResumenHoy["calculos"]>) => ({ calculo: c?.[clave], valorCalculo: v ? Number(v[clave]) : undefined });
	const comun = { estado: carga.estado, alReintentar: recargar } as const;
	const error = <EstadoError titulo="No pudimos traer la caja de hoy" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} />;
	const vacio = (titulo: string) => <EstadoVacio icono={<Banknote />} titulo={titulo} descripcion="Aparecerán aquí con el primer cobro del día." />;
	const estadoTabla = carga.estado === "cargando" ? "cargando" : "listo";
	return (
		<>
			<div className={REJILLA_INDICADORES}>
				<Indicador {...comun} rotulo="Cobrado hoy" {...desglose("cobrado")} valor={v ? importe(v.cobrado) : undefined} detalle={v ? `${entero.format(v.pagos)} pagos` : undefined} className={INDICADOR_PROTAGONISTA} />
				<Indicador estado={retenidas.estado} alReintentar={recargarRetenidas} rotulo="Propinas retenidas" valor={retenidas.estado === "listo" ? importe(Number(retenidas.datos.totales.retenida)) : undefined} detalle={retenidas.estado === "listo" ? `${entero.format(retenidas.datos.propinaRetenidaPct)} % para el restaurante` : undefined} />
				<Indicador {...comun} rotulo="Ticket medio" {...desglose("ticketPromedio")} valor={v ? importe(v.ticketPromedio) : undefined} detalle={v ? `${entero.format(v.ordenesPagadas)} cuentas pagadas` : undefined} />
				<Indicador {...comun} rotulo="Comensales" {...desglose("comensales")} valor={v ? entero.format(v.comensales) : undefined} />
			</div>
			<div className="grid grid-cols-1 items-start gap-(--espacio-xl) xl:grid-cols-2">
				<BloquePanel plegable abierto titulo="Por método de pago">
					<Tabla
						leyenda="Cobros de hoy por método de pago"
						columnas={columnasMetodo}
						filas={carga.estado === "listo" ? carga.datos.porMetodo : []}
						claveFila={(m) => m.metodo}
						estado={estadoTabla}
						error={carga.estado === "error" ? error : undefined}
						vacio={vacio("Todavía no hay cobros hoy")}
					/>
				</BloquePanel>
				<BloquePanel plegable titulo="Por persona que cobró">
					<Tabla
						leyenda="Cobros de hoy por persona"
						columnas={columnasCajero}
						filas={carga.estado === "listo" ? carga.datos.porCajero : []}
						claveFila={(c) => c.nombre}
						estado={estadoTabla}
						error={carga.estado === "error" ? error : undefined}
						vacio={vacio("Todavía no hay cobros hoy")}
					/>
				</BloquePanel>
			</div>
		</>
	);
}

function Cortes() {
	const [soloActivos, setSoloActivos] = useState(true);
	const [carga, recargar] = useCarga(() => pedirPanel<Corte[]>("/caja/cortes"), "inicio admin: cortes de caja");
	return (
		<BloquePanel plegable abierto titulo="Cortes de caja" descripcion="Los veinte más recientes, de todo el personal." acciones={<Interruptor etiqueta="Solo activos" activo={soloActivos} alCambiar={setSoloActivos} />}>
			<Tabla
				leyenda="Cortes de caja recientes"
				columnas={columnasCorte}
				filas={carga.estado === "listo" && Array.isArray(carga.datos) ? carga.datos.filter((c) => !soloActivos || c.estatus === "abierto") : []}
				claveFila={(c) => c.id}
				estado={carga.estado === "cargando" ? "cargando" : "listo"}
				tablaDesde="contenedor-amplio"
				error={carga.estado === "error" ? <EstadoError titulo="No pudimos traer los cortes" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} /> : undefined}
				vacio={<EstadoVacio icono={<Receipt />} titulo={soloActivos ? "No hay cortes abiertos" : "Aún no hay cortes de caja"} descripcion={soloActivos ? "Quita «Solo activos» para ver los cortes cerrados." : "Cada apertura y cierre de caja quedará registrado aquí."} />}
			/>
		</BloquePanel>
	);
}

export function PanelCaja() {
	return (
		<div className="flex flex-col gap-(--espacio-xl)">
			<Hoy />
			<Cortes />
		</div>
	);
}
