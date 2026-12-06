"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { SidebarSection } from "@/config/navigation/tipos";
import { Boton } from "@/components/ui/Boton";
import { Buscador } from "@/components/ui/Buscador";
import { CerrarDialogo, Dialogo } from "@/components/ui/Dialogo";

/**
 * «Buscar» en la barra lateral: abre un diálogo con un campo y la lista de pantallas del panel,
 * que se filtra al escribir (sin tildes ni mayúsculas); cada resultado lleva a su pantalla.
 */
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function BuscarPantalla({ secciones, soloIcono = false }: { secciones: SidebarSection[]; soloIcono?: boolean }) {
	const [abierto, setAbierto] = useState(false);
	const [consulta, setConsulta] = useState("");

	const pantallas = useMemo(
		() =>
			secciones.flatMap((s) =>
				s.items.flatMap((i) =>
					i.children?.length
						? i.children.map((h) => ({ key: h.key, href: h.href ?? "#", texto: `${i.label}: ${h.label}`, grupo: s.label, icono: h.icon }))
						: [{ key: i.key, href: i.href ?? "#", texto: i.label, grupo: s.label, icono: i.icon }],
				),
			),
		[secciones],
	);
	const q = normalizar(consulta.trim());
	const resultados = pantallas.filter((p) => !q || normalizar(`${p.texto} ${p.grupo}`).includes(q));

	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (!a) setConsulta("");
			}}
			titulo="Buscar pantalla"
			descripcion="Escribe el nombre de lo que buscas y ve directo a esa pantalla."
			disparador={
				<Boton variante="secundario" tamano="compacto" soloIcono={soloIcono} anchoCompleto={!soloIcono} icono={<Search />} className="transition-none" data-prueba="buscar-pantalla">
					Buscar
				</Boton>
			}
		>
			<div className="flex flex-col gap-(--espacio-md)">
				<Buscador etiqueta="Buscar pantalla" valor={consulta} alCambiar={setConsulta} marcador="Reservas, nómina, mermas…" />
				{resultados.length === 0 ? (
					<p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">Ninguna pantalla coincide con esa búsqueda.</p>
				) : (
					<ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Pantallas">
						{resultados.map((p) => (
							<li key={p.key}>
								<CerrarDialogo asChild>
									<Link
										href={p.href}
										className="flex min-h-11 items-center gap-3 rounded-control px-3 text-(length:--texto-pequeno) text-texto-principal no-underline al-pasar:bg-superficie-cafe focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foco [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]"
									>
										{p.icono}
										<span className="min-w-0 flex-1">{p.texto}</span>
										<span className="shrink-0 text-texto-tenue">{p.grupo}</span>
									</Link>
								</CerrarDialogo>
							</li>
						))}
					</ul>
				)}
			</div>
		</Dialogo>
	);
}
