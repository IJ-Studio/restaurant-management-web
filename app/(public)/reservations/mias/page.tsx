"use client";

import { EncabezadoPublico } from "@/components/marca/EncabezadoPublico";
import MisReservas from "@/components/reservations/MisReservas";
import { BotonEnlace } from "@/components/ui/BotonEnlace";

/** Mis reservas (`/reservations/mias`): el cliente con sesión las consulta, edita y cancela. */
export default function PaginaMisReservas() {
	return (
		<div className="contenedor-pagina max-w-[48rem] pb-(--espacio-entre-secciones)">
			<EncabezadoPublico
				ruta="/reservations/mias"
				titulo="Mis reservas"
				entradilla="Aquí aparecen las reservas que haces con tu sesión iniciada. Puedes cambiarlas o cancelarlas hasta 2 horas antes."
				acciones={
					<BotonEnlace href="/reservations" variante="primario">
						Reservar mesa
					</BotonEnlace>
				}
			/>
			<MisReservas />
		</div>
	);
}
