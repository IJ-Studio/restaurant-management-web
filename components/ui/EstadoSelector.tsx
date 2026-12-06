"use client";

import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Campo } from "./Campo";
import { DialogoConfirmacion } from "./DialogoConfirmacion";
import { ESTADOS, type ClaveEstado } from "./estados";
import { claseInsignia, Insignia } from "./Insignia";

/** Estado estático con el diseño único del catálogo (`estados.ts`). */
export function EstadoInsignia({ estado, texto, className }: { estado: ClaveEstado; texto?: string; className?: string }) {
	const e = ESTADOS[estado];
	const Icono = e.icono;
	return (
		<Insignia tono={e.tono} icono={<Icono />} className={cn("whitespace-nowrap", className)}>
			{texto ?? e.texto}
		</Insignia>
	);
}

export interface EstadoSelectorProps {
	/** Estado actual. */
	valor: ClaveEstado;
	/** Estados a los que se puede pasar a mano; el actual se muestra marcado. Sin otra opción, queda estático. */
	opciones: ClaveEstado[];
	/** A qué cosa pertenece, para el lector y el diálogo: «la mesa 4», «a Ana López». */
	objeto: string;
	/** Se llama tras confirmar. Si falla (lanza), el diálogo sigue abierto con el error. */
	alCambiar: (siguiente: ClaveEstado, motivo?: string) => void | Promise<unknown>;
	/** Estados que piden escribir un motivo antes de confirmar (por ejemplo, cancelar). */
	exigeMotivo?: (siguiente: ClaveEstado) => boolean;
	/** Qué más pasa al cambiar a ese estado (se añade al texto del diálogo). */
	aviso?: (siguiente: ClaveEstado) => string | undefined;
	deshabilitado?: boolean;
	className?: string;
}

/**
 * Estado que se cambia desde la propia insignia: un desplegable con los estados posibles y, al
 * elegir uno, un diálogo de confirmación antes de guardar (nunca cambia de golpe).
 */
export function EstadoSelector({ valor, opciones, objeto, alCambiar, exigeMotivo, aviso, deshabilitado, className }: EstadoSelectorProps) {
	const [menu, setMenu] = useState(false);
	const [siguiente, setSiguiente] = useState<ClaveEstado | null>(null);
	const [motivo, setMotivo] = useState("");

	const actual = ESTADOS[valor];
	const hayOtras = opciones.some((o) => o !== valor);
	if (deshabilitado || !hayOtras) return <EstadoInsignia estado={valor} className={className} />;

	const Icono = actual.icono;
	const todas = opciones.includes(valor) ? opciones : [valor, ...opciones];
	const destino = siguiente ? ESTADOS[siguiente] : null;
	const pideMotivo = siguiente ? !!exigeMotivo?.(siguiente) : false;
	const extra = siguiente ? aviso?.(siguiente) : undefined;

	return (
		<>
			<Popover.Root open={menu} onOpenChange={setMenu}>
				<Popover.Trigger asChild>
					<button
						type="button"
						aria-label={`Estado de ${objeto}: ${actual.texto}. Cambiar estado`}
						className={cn(
							claseInsignia(actual.tono),
							"relative cursor-pointer whitespace-nowrap al-pasar:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco",
							// Zona de toque más alta que la insignia, sin agrandarla.
							"after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']",
							className,
						)}
					>
						<span aria-hidden="true">
							<Icono />
						</span>
						<span>{actual.texto}</span>
						<ChevronDown aria-hidden="true" />
					</button>
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Content
						align="start"
						sideOffset={6}
						collisionPadding={16}
						aria-label={`Estados posibles de ${objeto}`}
						className="menu-flotante z-[110] flex min-w-48 flex-col rounded-dialogo border border-borde-sutil bg-superficie-elevada p-1.5 text-texto-principal shadow-flotante"
					>
						<ul className="m-0 flex list-none flex-col gap-0.5 p-0">
							{todas.map((clave) => {
								const e = ESTADOS[clave];
								const OpcionIcono = e.icono;
								const esActual = clave === valor;
								return (
									<li key={clave}>
										<button
											type="button"
											aria-current={esActual ? "true" : undefined}
											disabled={esActual}
											onClick={() => {
												setMenu(false);
												setMotivo("");
												setSiguiente(clave);
											}}
											className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-3 text-start text-(length:--texto-pequeno) font-medium text-texto-principal al-pasar:bg-superficie-cafe disabled:cursor-default disabled:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foco [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]"
										>
											<OpcionIcono aria-hidden="true" />
											<span className="flex-1">{e.texto}</span>
											{esActual && <Check aria-hidden="true" />}
										</button>
									</li>
								);
							})}
						</ul>
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
			{siguiente && destino && (
				<DialogoConfirmacion
					abierto
					alCambiarAbierto={(a) => !a && setSiguiente(null)}
					titulo={`¿Cambiar el estado de ${objeto}?`}
					descripcion={`Pasará de «${actual.texto}» a «${destino.texto}».${extra ? ` ${extra}` : ""}`}
					textoConfirmar={`Cambiar a ${destino.texto}`}
					textoCargando="Guardando…"
					destructiva={destino.tono === "error"}
					mensajeError={pideMotivo && motivo.trim().length < 3 ? "Escribe el motivo (al menos 3 letras)." : "No se pudo cambiar el estado. Inténtalo de nuevo."}
					alConfirmar={async () => {
						if (pideMotivo && motivo.trim().length < 3) throw new Error("motivo");
						await alCambiar(siguiente, pideMotivo ? motivo.trim() : undefined);
					}}
				>
					{pideMotivo && <Campo etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} />}
				</DialogoConfirmacion>
			)}
		</>
	);
}
