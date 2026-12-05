"use client";

import { useState } from "react";
import { CalendarX, PenLine, Phone } from "lucide-react";
import { CargadorMarca } from "@/components/marca/CargadorMarca";
import { Aviso } from "@/components/ui/Aviso";
import { Boton } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { AreaTexto, Campo } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { DialogoConfirmacion } from "@/components/ui/DialogoConfirmacion";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Insignia, type TonoInsignia } from "@/components/ui/Insignia";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { restaurantConfig } from "@/config/restaurant.config";
import { cancelarMiReserva, editarMiReserva, getHorasMiReserva, getMisReservas, type MiReserva, type ReglasRestaurante } from "@/features/reservations/services/reservations.service";
import { useCarga } from "@/hooks/useCarga";
import { useReglas } from "@/hooks/useReglas";
import { mensajeDeError } from "@/lib/api";
import { esReservaFinal } from "@/lib/reservas/estados";
import { registrarError } from "@/lib/registro/registrar-error";
import { LIMITES_RESERVA } from "@/lib/validacion/formularios";
import SelectorDiaHora, { instanteDelRestaurante } from "./SelectorDiaHora";

const ESTATUS: Record<string, { texto: string; tono: TonoInsignia }> = {
	pendiente: { texto: "Pendiente", tono: "aviso" },
	confirmada: { texto: "Confirmada", tono: "exito" },
	cancelada: { texto: "Cancelada", tono: "error" },
	completada: { texto: "Completada", tono: "neutro" },
	no_show: { texto: "No llegó", tono: "neutro" },
};

// La hora es la del restaurante, no la del navegador.
const cuando = (fechaHora: string) =>
	new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Mexico_City" }).format(new Date(fechaHora));

export default function MisReservas() {
	const [carga, recargar] = useCarga(getMisReservas, "mis reservas");
	const [editando, setEditando] = useState<MiReserva | null>(null);
	const [cancelando, setCancelando] = useState<MiReserva | null>(null);
	const [motivo, setMotivo] = useState("");
	const [errorCancelar, setErrorCancelar] = useState<string | undefined>();
	const { reglas } = useReglas();
	const { notificar } = useNotificaciones();

	if (carga.estado === "cargando") return <CargadorMarca texto="Buscando tus reservas…" className="py-12" />;
	if (carga.estado === "error") return <EstadoError titulo="No pudimos traer tus reservas" alReintentar={recargar} />;
	if (carga.datos.length === 0)
		return (
			<EstadoVacio
				icono={<CalendarX />}
				titulo="Aún no tienes reservas en tu cuenta"
				descripcion="Si reservaste sin iniciar sesión, llámanos para cambiarla."
				accion={
					<BotonEnlace href={restaurantConfig.contact.phoneHref} variante="secundario" icono={<Phone />}>
						{`Llamar al ${restaurantConfig.contact.phone}`}
					</BotonEnlace>
				}
			/>
		);

	// El API las manda de la más lejana a la más antigua: las vigentes se leen de la más próxima.
	const vigentes = carga.datos.filter((r) => !esReservaFinal(r.estatus)).reverse();
	const anteriores = carga.datos.filter((r) => esReservaFinal(r.estatus));

	const cancelar = async () => {
		if (!cancelando) return;
		try {
			await cancelarMiReserva(cancelando.id, motivo.trim());
			notificar({ tono: "exito", titulo: "Reserva cancelada" });
			await recargar({ silenciosa: true });
		} catch (error) {
			registrarError(error, "mis reservas: cancelar");
			setErrorCancelar(mensajeDeError(error, "No pudimos cancelarla. Inténtalo de nuevo o llámanos."));
			throw error;
		}
	};

	const lista = (titulo: string, reservas: MiReserva[]) =>
		reservas.length > 0 && (
			<section aria-label={titulo} className="flex flex-col gap-(--espacio-md)">
				<h2 className="m-0 font-titulos text-(length:--texto-titulo-2) font-normal">{titulo}</h2>
				<ul className="m-0 flex list-none flex-col gap-(--espacio-md) p-0">
					{reservas.map((r) => {
						const estatus = ESTATUS[r.estatus] ?? { texto: r.estatus, tono: "neutro" as const };
						return (
							<li key={r.id} className="flex flex-col gap-(--espacio-sm) rounded-tarjeta border border-borde-sutil bg-superficie p-(--espacio-lg)">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h3 className="m-0 font-titulos text-(length:--texto-titulo-3) font-normal first-letter:uppercase">{cuando(r.fechaHora)}</h3>
									<Insignia tono={estatus.tono}>{estatus.texto}</Insignia>
								</div>
								<p className="m-0 text-texto-secundario">
									{[`${r.numComensales} ${r.numComensales === 1 ? "persona" : "personas"}`, r.mesaNumero && `Mesa ${r.mesaNumero}`, r.ocasion].filter(Boolean).join(" · ")}
								</p>
								{r.peticionesEspeciales && <p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">{r.peticionesEspeciales}</p>}
								{r.motivoCancelacion && <p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">{`Motivo: ${r.motivoCancelacion}`}</p>}
								{r.modificable ? (
									<div className="flex flex-wrap gap-3 pt-1">
										<Boton variante="secundario" icono={<PenLine />} onClick={() => setEditando(r)} deshabilitado={!reglas}>
											Editar
										</Boton>
										<Boton
											variante="peligro"
											onClick={() => {
												setMotivo("");
												setErrorCancelar(undefined);
												setCancelando(r);
											}}
										>
											Cancelar reserva
										</Boton>
									</div>
								) : (
									!esReservaFinal(r.estatus) && <Aviso tono="info">{`Faltan menos de 2 horas: para cambiarla, llama al ${restaurantConfig.contact.phone}.`}</Aviso>
								)}
							</li>
						);
					})}
				</ul>
			</section>
		);

	return (
		<div className="flex flex-col gap-(--espacio-xl)">
			{lista("Próximas", vigentes)}
			{lista("Anteriores", anteriores)}
			{editando && reglas && (
				<EditarReserva
					key={editando.id}
					reserva={editando}
					reglas={reglas}
					alCerrar={() => setEditando(null)}
					alGuardar={async () => {
						setEditando(null);
						notificar({ tono: "exito", titulo: "Reserva actualizada" });
						await recargar({ silenciosa: true });
					}}
				/>
			)}
			<DialogoConfirmacion
				abierto={!!cancelando}
				alCambiarAbierto={(abierto) => !abierto && setCancelando(null)}
				titulo="¿Cancelar tu reserva?"
				descripcion={cancelando ? `Se libera tu mesa del ${cuando(cancelando.fechaHora)}. No se puede deshacer.` : ""}
				textoConfirmar="Cancelar reserva"
				textoCancelar="Conservarla"
				textoCargando="Cancelando…"
				destructiva
				mensajeError={errorCancelar}
				alConfirmar={cancelar}
			>
				<Campo etiqueta="Motivo" opcional maxLength={300} autoComplete="off" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
			</DialogoConfirmacion>
		</div>
	);
}

function EditarReserva({ reserva, reglas, alCerrar, alGuardar }: { reserva: MiReserva; reglas: ReglasRestaurante; alCerrar: () => void; alGuardar: () => Promise<void> }) {
	const local = new Date(Date.parse(reserva.fechaHora) + reglas.utcOffsetMin * 60_000).toISOString();
	const inicial = { fecha: local.slice(0, 10), hora: local.slice(11, 16) };
	const [datos, setDatos] = useState({ ...inicial, numComensales: reserva.numComensales, ocasion: reserva.ocasion ?? "", peticiones: reserva.peticionesEspeciales ?? "" });
	const [error, setError] = useState<string | null>(null);
	const [guardando, setGuardando] = useState(false);

	// Solo viaja lo que cambió.
	const cambios = {
		...(datos.hora && (datos.fecha !== inicial.fecha || datos.hora !== inicial.hora) ? { fechaHora: instanteDelRestaurante(datos.fecha, datos.hora, reglas.utcOffsetMin) } : {}),
		...(datos.numComensales !== reserva.numComensales ? { numComensales: datos.numComensales } : {}),
		...(datos.ocasion !== (reserva.ocasion ?? "") ? { ocasion: datos.ocasion } : {}),
		...(datos.peticiones !== (reserva.peticionesEspeciales ?? "") ? { peticionesEspeciales: datos.peticiones } : {}),
	};

	const guardar = async (e: React.FormEvent) => {
		e.preventDefault();
		if (guardando) return;
		if (!datos.hora) return setError("Elige una hora.");
		if (Object.keys(cambios).length === 0) return alCerrar();
		setError(null);
		setGuardando(true);
		try {
			await editarMiReserva(reserva.id, cambios);
			await alGuardar();
		} catch (err) {
			registrarError(err, "mis reservas: editar");
			setError(mensajeDeError(err, "No pudimos guardar los cambios. Inténtalo de nuevo o llámanos."));
			setGuardando(false);
		}
	};

	return (
		<Dialogo
			abierto
			ancho="amplio"
			alCambiarAbierto={(abierto) => !abierto && alCerrar()}
			cerrable={!guardando}
			titulo="Editar reserva"
			descripcion="Si cambias la hora o las personas, conservamos tu mesa cuando sigue libre; si no, te asignamos otra."
			pie={
				<>
					<Boton variante="secundario" onClick={alCerrar} deshabilitado={guardando}>
						Volver
					</Boton>
					<Boton variante="primario" type="submit" form="editar-reserva" cargando={guardando} textoCargando="Guardando…">
						Guardar cambios
					</Boton>
				</>
			}
		>
			<form id="editar-reserva" noValidate onSubmit={guardar} className="flex flex-col gap-(--espacio-md)">
				<Campo
					etiqueta="Comensales"
					type="number"
					inputMode="numeric"
					min={1}
					max={reglas.reservas.comensalesMax}
					value={datos.numComensales}
					onChange={(e) => setDatos((d) => ({ ...d, numComensales: parseInt(e.target.value) || 1 }))}
				/>
				<SelectorDiaHora
					reglas={reglas}
					fecha={datos.fecha}
					hora={datos.hora}
					numComensales={datos.numComensales}
					alCambiar={(cambio) => setDatos((d) => ({ ...d, ...cambio }))}
					pedirHoras={(fecha, personas) => getHorasMiReserva(reserva.id, fecha, personas)}
				/>
				<Campo etiqueta="Ocasión" opcional maxLength={LIMITES_RESERVA.ocasion} value={datos.ocasion} onChange={(e) => setDatos((d) => ({ ...d, ocasion: e.target.value }))} />
				<AreaTexto etiqueta="Peticiones especiales" opcional rows={3} maxLength={LIMITES_RESERVA.peticiones} value={datos.peticiones} onChange={(e) => setDatos((d) => ({ ...d, peticiones: e.target.value }))} />
				{error && <Aviso tono="error">{error}</Aviso>}
			</form>
		</Dialogo>
	);
}
