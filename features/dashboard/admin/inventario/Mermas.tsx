"use client";

import { Archive } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { INDICADOR_PROTAGONISTA, REJILLA_INDICADORES } from "@/components/paneles/rejilla";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Indicador } from "@/components/ui/Indicador";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import { useInventory, type Merma } from "@/hooks/useInventory";
import { formatearDia } from "@/lib/formato/fecha";
import { contar } from "@/lib/formato/plural";
import { formatearImporte } from "@/lib/formato/precio";
import { conteo, suma } from "@/lib/paneles/calculo";
import { ETIQUETAS_MERMA } from "./DialogosInventario";

/**
 * Mermas: pantalla propia (antes, pestaña de Inventario). Las registra el personal de cocina desde su
 * panel; aquí el admin consulta el registro y lo que se pierde. Mismo hook que Inventario.
 */
const importe = (n: number) => formatearImporte(n) ?? "—";
const cantidad = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 });

const COLUMNAS: ColumnaTabla<Merma>[] = [
	{ clave: "producto", titulo: "Producto", principal: true, celda: (m) => m.productName },
	{ clave: "cantidad", titulo: "Cantidad", numerica: true, celda: (m) => <span className="whitespace-nowrap">{`${cantidad.format(m.quantity)} ${m.unit}`}</span> },
	{ clave: "motivo", titulo: "Motivo", celda: (m) => ETIQUETAS_MERMA[m.reason] ?? m.reason },
	{ clave: "que", titulo: "Qué pasó", celda: (m) => m.justification },
	{ clave: "reporta", titulo: "Reportado por", celda: (m) => m.reportedBy || "—" },
	{ clave: "fecha", titulo: "Fecha", celda: (m) => <span className="whitespace-nowrap">{formatearDia(m.date)}</span> },
	{ clave: "perdida", titulo: "Pérdida", numerica: true, celda: (m) => importe(Number(m.cost)) },
];

export function Mermas() {
	const { mermas, loading, error, recargar } = useInventory();
	const perdida = mermas.reduce((a, m) => a + Number(m.cost), 0);
	const indicador = { estado: loading ? ("cargando" as const) : error ? ("error" as const) : ("listo" as const), alReintentar: recargar };
	const errorCarga = error ? <EstadoError titulo="No pudimos traer las mermas" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} /> : undefined;

	return (
		<PlantillaPanel titulo="Mermas" descripcion="Lo que se pierde en almacén y en cocina, y por qué. Las registra el personal de cocina desde su panel.">
			<div className={REJILLA_INDICADORES}>
				<Indicador {...indicador} rotulo="Pérdida por mermas" calculo={suma("pérdida = suma del costo de cada merma registrada", mermas, (m) => `${m.productName} · ${m.date}`, (m) => Number(m.cost))} valorCalculo={perdida} valor={importe(perdida)} detalle={contar(mermas.length, "registro")} className={INDICADOR_PROTAGONISTA} />
				<Indicador {...indicador} rotulo="Registros" calculo={conteo("registros = todas las mermas registradas", mermas, (m) => m.productName, (m) => ETIQUETAS_MERMA[m.reason] ?? m.reason)} valorCalculo={mermas.length} valor={new Intl.NumberFormat("es-MX").format(mermas.length)} />
			</div>
			<BloquePanel titulo="Registro de mermas" descripcion={loading || error ? undefined : `Pérdida acumulada: ${importe(perdida)}.`}>
				<Tabla
					leyenda="Mermas registradas"
					tablaDesde="contenedor-amplio"
					columnas={COLUMNAS}
					filas={mermas}
					claveFila={(m) => m.id}
					estado={loading ? "cargando" : "listo"}
					error={errorCarga}
					vacio={<EstadoVacio icono={<Archive />} titulo="Sin mermas registradas" descripcion="Las registra el personal de cocina desde su panel; aquí se consultan." />}
				/>
			</BloquePanel>
		</PlantillaPanel>
	);
}
