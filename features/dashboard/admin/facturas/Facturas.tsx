"use client";

import { useCallback, useEffect, useState } from "react";
import { ReceiptText } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Boton } from "@/components/ui/Boton";
import { Buscador } from "@/components/ui/Buscador";
import { Campo, Selector } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Insignia } from "@/components/ui/Insignia";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import { api } from "@/lib/api";
import { primeraMayuscula } from "@/lib/formato/caja";
import { formatearDia } from "@/lib/formato/fecha";
import { formatearImporte } from "@/lib/formato/precio";
import { registrarError } from "@/lib/registro/registrar-error";
import { descargarPanel } from "@/lib/paneles/api-panel";
import { SolicitudesFactura } from "./SolicitudesFactura";

/**
 * Facturas (PLAN 5.5; PLAN-AMPLIACION D-24): el listado del administrador con `GET /facturas`,
 * paginado en el servidor (50 por página), con búsqueda por RFC, razón social o folio y filtro por
 * estatus. Sin datos de ejemplo: si no hay facturas, lo dice. Las facturas de cada pedido se siguen
 * pidiendo y descargando desde la confirmación del pago.
 */
interface Factura {
	id: string;
	ordenId: string;
	serie: string | null;
	folio: string | null;
	rfcReceptor: string;
	razonSocial: string;
	total: string | number | null;
	estatus: string | null;
	fechaEmision: string | null;
	/** El correo que dio el cliente al pedirla, o el de su cuenta. */
	correo?: string | null;
}
interface Pagina {
	facturas: Factura[];
	pagina: number;
	haySiguiente: boolean;
}

const importe = (v: Factura["total"]) => (v === null || v === "" ? "—" : (formatearImporte(Number(v)) ?? "—"));

const MOTIVOS_CANCELACION = [
	{ valor: "02", texto: "02 · Se emitió con errores (se vuelve a emitir)" },
	{ valor: "03", texto: "03 · La operación no se llevó a cabo (reembolso)" },
];

/** PDF y XML timbrados, directo de Facturapi (`GET /facturas/:id/archivo`). */
function Descargas({ factura }: { factura: Factura }) {
	const { notificar } = useNotificaciones();
	const nombre = [factura.serie, factura.folio].filter(Boolean).join("-") || factura.id.slice(0, 8);
	const bajar = (tipo: "pdf" | "xml") =>
		descargarPanel(`/facturas/${factura.id}/archivo?tipo=${tipo}`, `factura-${nombre}.${tipo}`).catch((e: unknown) => {
			registrarError(e, "facturas: descargar");
			notificar({ tono: "error", titulo: `No se pudo descargar el ${tipo.toUpperCase()}`, descripcion: "Vuelve a intentarlo en un momento." });
		});
	return (
		<>
			<Boton variante="secundario" tamano="compacto" aria-label={`Descargar el PDF de la factura ${nombre}`} onClick={() => void bajar("pdf")}>
				PDF
			</Boton>
			<Boton variante="secundario" tamano="compacto" aria-label={`Descargar el XML de la factura ${nombre}`} onClick={() => void bajar("xml")}>
				XML
			</Boton>
		</>
	);
}

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Facturapi manda el PDF y el XML al correo del cliente (`POST /facturas/:id/enviar`). */
function DialogoEnviar({ factura }: { factura: Factura }) {
	const { notificar } = useNotificaciones();
	const [abierto, setAbierto] = useState(false);
	const [correo, setCorreo] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [enviando, setEnviando] = useState(false);
	const nombre = [factura.serie, factura.folio].filter(Boolean).join("-") || "sin folio";
	async function enviar() {
		const email = correo.trim();
		if (!CORREO_VALIDO.test(email)) return setError("Escribe un correo válido.");
		setEnviando(true);
		try {
			await api.post(`/facturas/${encodeURIComponent(factura.id)}/enviar`, { email });
			notificar({ tono: "exito", titulo: `Factura ${nombre} enviada`, descripcion: `Le llegará a ${email} con el PDF y el XML.` });
			setAbierto(false);
		} catch (e) {
			registrarError(e, "facturas: enviar por correo");
			setError(e instanceof Error ? e.message : "No se pudo enviar. Vuelve a intentarlo.");
		} finally {
			setEnviando(false);
		}
	}
	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (a) {
					setCorreo(factura.correo ?? "");
					setError(null);
				}
			}}
			cerrable={!enviando}
			disparador={
				<Boton variante="secundario" tamano="compacto" aria-label={`Enviar por correo la factura ${nombre}`}>
					Enviar
				</Boton>
			}
			titulo={`Enviar la factura ${nombre}`}
			descripcion="Le llega al cliente con el PDF y el XML adjuntos."
			pie={
				<>
					<Boton variante="secundario" deshabilitado={enviando} onClick={() => setAbierto(false)}>
						Volver
					</Boton>
					<Boton cargando={enviando} textoCargando="Enviando…" onClick={() => void enviar()}>
						Enviar factura
					</Boton>
				</>
			}
		>
			<Campo
				etiqueta="Correo del cliente"
				type="email"
				autoComplete="off"
				value={correo}
				onChange={(e) => {
					setCorreo(e.target.value);
					setError(null);
				}}
				onKeyDown={(e) => e.key === "Enter" && void enviar()}
				error={error ?? undefined}
			/>
		</Dialogo>
	);
}

/** Cancela el CFDI ante el SAT (`POST /facturas/:id/cancelar`). Con 02 la solicitud vuelve a la cola. */
function DialogoCancelar({ factura, alCancelar }: { factura: Factura; alCancelar: () => void }) {
	const { notificar } = useNotificaciones();
	const [abierto, setAbierto] = useState(false);
	const [motivo, setMotivo] = useState("02");
	const [error, setError] = useState<string | null>(null);
	const [enviando, setEnviando] = useState(false);
	const nombre = [factura.serie, factura.folio].filter(Boolean).join("-") || "sin folio";
	async function cancelar() {
		setEnviando(true);
		try {
			const r = await api.post<{ estatus: string }>(`/facturas/${encodeURIComponent(factura.id)}/cancelar`, { motivo });
			notificar(
				r.estatus === "cancelada"
					? { tono: "exito", titulo: `Factura ${nombre} cancelada`, descripcion: motivo === "02" ? "La solicitud volvió a la cola para emitir la corregida." : "Ya no tiene efectos fiscales." }
					: { tono: "aviso", titulo: "Cancelación en trámite", descripcion: "El SAT espera que el cliente la acepte." },
			);
			setAbierto(false);
			alCancelar();
		} catch (e) {
			registrarError(e, "facturas: cancelar");
			setError(e instanceof Error ? e.message : "No se pudo cancelar. Vuelve a intentarlo.");
		} finally {
			setEnviando(false);
		}
	}
	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (a) {
					setMotivo("02");
					setError(null);
				}
			}}
			cerrable={!enviando}
			disparador={
				<Boton variante="secundario" tamano="compacto" aria-label={`Cancelar la factura ${nombre}`}>
					Cancelar
				</Boton>
			}
			titulo={`Cancelar la factura ${nombre}`}
			descripcion="Se cancela ante el SAT y no se puede deshacer."
			pie={
				<>
					<Boton variante="secundario" deshabilitado={enviando} onClick={() => setAbierto(false)}>
						Volver
					</Boton>
					<Boton cargando={enviando} textoCargando="Cancelando…" onClick={() => void cancelar()}>
						Cancelar factura
					</Boton>
				</>
			}
		>
			<Selector etiqueta="Motivo" opciones={MOTIVOS_CANCELACION} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
			{error && (
				<p role="alert" className="m-0 mt-(--espacio-md) text-error">
					{error}
				</p>
			)}
		</Dialogo>
	);
}

export function Facturas() {
	const [pagina, setPagina] = useState(1);
	const [versionCola, setVersionCola] = useState(0);
	const [busqueda, setBusqueda] = useState("");
	const [estatus, setEstatus] = useState("vigente");
	const [datos, setDatos] = useState<Pagina | null>(null);
	const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");

	const cargar = useCallback(async () => {
		setEstado("cargando");
		const params = new URLSearchParams({ pagina: String(pagina) });
		if (estatus !== "todas") params.set("estatus", estatus);
		if (busqueda.trim()) params.set("q", busqueda.trim());
		try {
			setDatos(await api.get<Pagina>(`/facturas?${params}`));
			setEstado("listo");
		} catch (e) {
			registrarError(e, "facturas: cargar");
			setEstado("error");
		}
	}, [pagina, estatus, busqueda]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial y al cambiar filtros
		void cargar();
	}, [cargar]);

	const filtrar = (f: () => void) => {
		f();
		setPagina(1);
	};

	const columnas: ColumnaTabla<Factura>[] = [
		{ clave: "folio", titulo: "Folio", principal: true, celda: (f) => [f.serie, f.folio].filter(Boolean).join("-") || "Sin folio" },
		{
			clave: "receptor",
			titulo: "Receptor",
			celda: (f) => (
				<span className="flex flex-col gap-0.5">
					<span>{primeraMayuscula(f.razonSocial)}</span>
					<span className="text-(length:--texto-pequeno) font-normal text-texto-secundario">{f.rfcReceptor}</span>
				</span>
			),
		},
		{ clave: "fecha", titulo: "Emitida", celda: (f) => formatearDia(f.fechaEmision) ?? "—" },
		{ clave: "total", titulo: "Total", numerica: true, celda: (f) => importe(f.total) },
		{
			clave: "estatus",
			titulo: "Estatus",
			celda: (f) =>
				f.estatus === "cancelada" ? (
					<Insignia tono="neutro" className="whitespace-nowrap">Cancelada</Insignia>
				) : (
					<Insignia tono="exito" className="whitespace-nowrap">Vigente</Insignia>
				),
		},
				{
			clave: "acciones",
			titulo: "Acciones",
			celda: (f) => (
				<span className="flex flex-wrap gap-2">
					<Descargas factura={f} />
					{f.estatus !== "cancelada" && <DialogoEnviar factura={f} />}
					{f.estatus !== "cancelada" && <DialogoCancelar
							factura={f}
							alCancelar={() => {
								void cargar();
								setVersionCola((v) => v + 1);
							}}
						/>}
				</span>
			),
		},
	];

	const filas = datos?.facturas ?? [];
	const filtrando = busqueda.trim() !== "" || estatus !== "vigente";
	return (
		<PlantillaPanel titulo="Facturas" descripcion="Las facturas que piden los clientes al pagar su pedido.">
			<SolicitudesFactura alEmitir={() => void cargar()} version={versionCola} />
			<BloquePanel
				titulo="Todas las facturas"
				acciones={
					<div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
						<Buscador etiqueta="Buscar por RFC, razón social o folio" valor={busqueda} alCambiar={(v) => filtrar(() => setBusqueda(v))} marcador="RFC, razón social o folio" />
						<Selector
							etiqueta="Estatus"
							opciones={[
								{ valor: "todas", texto: "Todas" },
								{ valor: "vigente", texto: "Vigentes" },
								{ valor: "cancelada", texto: "Canceladas" },
							]}
							value={estatus}
							onChange={(e) => filtrar(() => setEstatus(e.target.value))}
						/>
					</div>
				}
			>
				<Tabla
					leyenda="Facturas"
					columnas={columnas}
					filas={filas}
					claveFila={(f) => f.id}
					estado={estado === "cargando" ? "cargando" : "listo"}
					error={estado === "error" ? <EstadoError titulo="No pudimos traer las facturas" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} /> : undefined}
					vacio={
						<EstadoVacio
							icono={<ReceiptText />}
							nivelTitulo={3}
							titulo={filtrando ? "Ninguna factura coincide" : "Todavía no hay facturas"}
							descripcion={filtrando ? "Prueba con otra búsqueda o quita el filtro." : "Aparecerán aquí cuando un cliente pida la suya al pagar."}
						/>
					}
				/>
				{(pagina > 1 || datos?.haySiguiente) && (
					<nav aria-label="Páginas de facturas" className="mt-(--espacio-md) flex items-center justify-between gap-3">
						<Boton variante="secundario" tamano="compacto" deshabilitado={pagina === 1 || estado === "cargando"} onClick={() => setPagina((p) => p - 1)}>
							Anterior
						</Boton>
						<span className="text-(length:--texto-pequeno) text-texto-secundario">Página {pagina}</span>
						<Boton variante="secundario" tamano="compacto" deshabilitado={!datos?.haySiguiente || estado === "cargando"} onClick={() => setPagina((p) => p + 1)}>
							Siguiente
						</Boton>
					</nav>
				)}
			</BloquePanel>
		</PlantillaPanel>
	);
}
