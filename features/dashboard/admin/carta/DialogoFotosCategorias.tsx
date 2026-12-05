"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { SubidaImagen } from "@/features/dashboard/admin/comun/SubidaImagen";
import type { FotoCategoria } from "./useCartaAdmin";

/**
 * Apartado «Fotos de categorías» de la carta: una foto por categoría, la que se ve en la sección de
 * esa categoría del menú público (sin foto propia se usa la del primer platillo que tenga). Cada foto
 * se guarda en cuanto se sube o se quita (`PATCH /platillos/categorias/:id`), así que no hay
 * «Guardar»: cada categoría avisa por separado y, si falla, conserva la foto anterior.
 */

function FilaCategoria({ categoria, guardar }: { categoria: FotoCategoria; guardar: (id: number, url: string) => Promise<boolean> }) {
	const { notificar } = useNotificaciones();
	const [url, setUrl] = useState(categoria.imageUrl);
	const [guardando, setGuardando] = useState(false);

	async function cambiar(nueva: string) {
		setGuardando(true);
		const ok = await guardar(categoria.id, nueva);
		setGuardando(false);
		if (ok) {
			setUrl(nueva);
			notificar({ tono: "exito", titulo: nueva ? `Foto de ${categoria.nombre} guardada` : `Foto de ${categoria.nombre} quitada` });
		} else {
			notificar({ tono: "error", titulo: `No se pudo guardar la foto de ${categoria.nombre}`, descripcion: "La anterior se conserva. Vuelve a intentarlo en un momento." });
		}
	}

	return (
		<li className="rounded-tarjeta border border-borde-sutil p-(--espacio-md)" data-prueba={`foto-categoria-${categoria.id}`} aria-busy={guardando}>
			<SubidaImagen
				destino="categorias"
				rotulo={categoria.nombre}
				valor={{ url, publicId: "" }}
				alCambiar={(v) => void cambiar(v.url)}
				textoAlternativo={`Foto de la categoría ${categoria.nombre}`}
			/>
		</li>
	);
}

export function DialogoFotosCategorias({ categorias, guardar }: { categorias: FotoCategoria[]; guardar: (id: number, url: string) => Promise<boolean> }) {
	const [abierto, setAbierto] = useState(false);
	const sinFoto = categorias.filter((c) => !c.imageUrl).length;
	return (
		<Dialogo
			ancho="amplio"
			abierto={abierto}
			alCambiarAbierto={setAbierto}
			disparador={
				<Boton variante="secundario" tamano="compacto" anchoCompleto icono={<ImageIcon />} deshabilitado={categorias.length === 0}>
					Fotos de categorías
				</Boton>
			}
			titulo="Fotos de categorías"
			descripcion={sinFoto ? `${sinFoto} de ${categorias.length} sin foto propia: en el menú se usa la de su primer platillo.` : "Todas las categorías tienen foto."}
			pie={<Boton onClick={() => setAbierto(false)}>Listo</Boton>}
		>
			<ul className="m-0 grid list-none grid-cols-1 gap-(--espacio-md) p-0 lg:grid-cols-2" aria-label="Categorías de la carta">
				{categorias.map((c) => (
					<FilaCategoria key={`${c.id}-${c.imageUrl}`} categoria={c} guardar={guardar} />
				))}
			</ul>
		</Dialogo>
	);
}
