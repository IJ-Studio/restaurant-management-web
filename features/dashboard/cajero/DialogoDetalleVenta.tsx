"use client";

import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { EstadoError } from "@/components/ui/EstadoError";
import { useCarga } from "@/hooks/useCarga";
import { formatearImporte } from "@/lib/formato/precio";
import { pedirPanel } from "@/lib/paneles/api-panel";

/** `GET /pedidos/:id`: la cuenta con su consumo y sus pagos. */
interface Detalle {
	id: string;
	folio: string | null;
	mesa: string | null;
	tipo: string;
	mesero: string | null;
	numComensales: number;
	tiempoApertura: string | null;
	total: string;
	pagado: string;
	items: { id: number; cantidad: number; precioUnitario: string; subtotal: string; notas: string | null; platillo: { nombre: string | null } }[];
	pagos: { id: number; metodo: string | null; monto: string; propina: string; recibido?: string; cambio?: string; referencia: string | null; cajero: string | null; creadoEn: string }[];
}

const importe = (n: unknown) => formatearImporte(Number(n) || 0) ?? "—";
const fechaHora = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const momento = (iso: string | null) => (iso ? fechaHora.format(new Date(iso)) : "—");

/** Detalle de una venta cobrada: lo que se consumió y cómo se pagó, con quién y cuándo. */
export function DialogoDetalleVenta({ ordenId, alCerrar }: { ordenId: string | null; alCerrar: () => void }) {
	return (
		<Dialogo abierto={ordenId !== null} alCambiarAbierto={(a) => !a && alCerrar()} ancho="amplio" titulo="Detalle de venta" pie={<Boton variante="secundario" className="min-h-12" onClick={alCerrar}>Cerrar</Boton>}>
			{ordenId && <Contenido ordenId={ordenId} />}
		</Dialogo>
	);
}

function Contenido({ ordenId }: { ordenId: string }) {
	const [carga, recargar] = useCarga(() => pedirPanel<Detalle>(`/pedidos/${ordenId}`), "caja: detalle de venta");
	if (carga.estado === "error") return <EstadoError titulo="No pudimos traer la venta" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} />;
	if (carga.estado !== "listo") return <p className="m-0 text-texto-secundario">Cargando…</p>;
	const d = carga.datos;
	const cobradoTotal = d.pagos.reduce((a, p) => a + Number(p.monto) + Number(p.propina), 0);
	const propinas = d.pagos.reduce((a, p) => a + Number(p.propina), 0);
	const ultimoCobro = d.pagos.at(-1)?.creadoEn ?? null;
	return (
		<div className="flex flex-col gap-(--espacio-md)">
			<dl className="m-0 grid grid-cols-2 gap-x-(--espacio-md) gap-y-2 sm:grid-cols-3">
				<Dato rotulo="Cuenta" valor={d.folio ?? d.id.slice(0, 6).toUpperCase()} />
				<Dato rotulo={d.mesa ? "Mesa" : "Tipo"} valor={d.mesa ?? d.tipo} />
				<Dato rotulo="Comensales" valor={String(d.numComensales)} />
				<Dato rotulo="Mesero" valor={d.mesero ?? "—"} />
				<Dato rotulo="Abierta" valor={momento(d.tiempoApertura)} />
				<Dato rotulo="Cobrada" valor={momento(ultimoCobro)} />
			</dl>

			<table className="w-full border-collapse text-left">
				<caption className="mb-2 text-left font-semibold text-texto-principal">Consumo</caption>
				<thead className="text-(length:--texto-pequeno) text-texto-secundario">
					<tr>
						<th scope="col" className="py-1 pr-2 font-normal">Cant.</th>
						<th scope="col" className="py-1 pr-2 font-normal">Platillo</th>
						<th scope="col" className="py-1 pr-2 text-right font-normal">Precio</th>
						<th scope="col" className="py-1 text-right font-normal">Importe</th>
					</tr>
				</thead>
				<tbody>
					{d.items.map((i) => (
						<tr key={i.id} className="border-t border-borde-sutil">
							<td className="py-1 pr-2 tabular-nums">{i.cantidad}</td>
							<td className="py-1 pr-2">
								{i.platillo.nombre ?? "—"}
								{i.notas && <span className="block text-(length:--texto-pequeno) text-texto-secundario">{i.notas}</span>}
							</td>
							<td className="py-1 pr-2 text-right tabular-nums whitespace-nowrap">{importe(i.precioUnitario)}</td>
							<td className="py-1 text-right tabular-nums whitespace-nowrap">{importe(i.subtotal)}</td>
						</tr>
					))}
				</tbody>
				<tfoot>
					<tr className="border-t border-borde-sutil font-semibold">
						<th scope="row" colSpan={3} className="py-1 pr-2 text-left">Total del consumo</th>
						<td className="py-1 text-right tabular-nums whitespace-nowrap">{importe(d.total)}</td>
					</tr>
				</tfoot>
			</table>

			<section aria-label="Pagos" className="flex flex-col gap-2">
				<h3 className="m-0 font-semibold text-texto-principal">{d.pagos.length > 1 ? `Pagos (${d.pagos.length})` : "Pago"}</h3>
				{d.pagos.length === 0 ? (
					<p className="m-0 text-texto-secundario">Todavía no tiene pagos.</p>
				) : (
					<ul className="m-0 flex list-none flex-col gap-2 p-0">
						{d.pagos.map((p) => (
							<li key={p.id} className="rounded-control border border-borde-sutil p-3">
								<p className="m-0 font-semibold">{`${p.metodo ?? "—"} · ${momento(p.creadoEn)}`}</p>
								<dl className="m-0 mt-1 grid grid-cols-2 gap-x-(--espacio-md) gap-y-1 sm:grid-cols-3">
									<Dato rotulo="Consumo pagado" valor={importe(p.monto)} />
									<Dato rotulo="Propina" valor={importe(p.propina)} />
									{p.recibido !== undefined && <Dato rotulo="Recibido" valor={importe(p.recibido)} />}
									{p.cambio !== undefined && <Dato rotulo="Cambio" valor={importe(p.cambio)} />}
									{p.referencia && <Dato rotulo="Referencia" valor={p.referencia} />}
									<Dato rotulo="Cobró" valor={p.cajero ?? "—"} />
								</dl>
							</li>
						))}
					</ul>
				)}
			</section>

			<dl className="m-0 grid grid-cols-2 gap-x-(--espacio-md) gap-y-1 border-t border-borde-sutil pt-2 sm:grid-cols-3">
				<Dato rotulo="Consumo cobrado" valor={importe(d.pagado)} />
				<Dato rotulo="Propinas" valor={importe(propinas)} />
				<Dato rotulo="Total cobrado" valor={importe(cobradoTotal)} destacado />
			</dl>
		</div>
	);
}

function Dato({ rotulo, valor, destacado }: { rotulo: string; valor: string; destacado?: boolean }) {
	return (
		<div className="flex flex-col">
			<dt className="text-(length:--texto-pequeno) text-texto-secundario">{rotulo}</dt>
			<dd className={destacado ? "m-0 texto-cifra-destacada" : "m-0 tabular-nums"}>{valor}</dd>
		</div>
	);
}
