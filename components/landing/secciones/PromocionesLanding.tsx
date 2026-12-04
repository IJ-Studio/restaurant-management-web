import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Imagen } from "@/components/ui/Imagen";
import { Insignia } from "@/components/ui/Insignia";
import { Contraetiqueta, type ParContraetiqueta } from "@/components/marca/Contraetiqueta";
import { agruparPromociones, tipoPaquete, type Promotion } from "@/features/shared/data/promotions";
import { formatearDia } from "@/lib/formato/fecha";
import { formatearPrecio } from "@/lib/formato/precio";
import { SeccionLanding } from "./SeccionLanding";
import { TextoSitio } from "./TextoSitio";
import { EsqueletoTarjetas } from "./EsqueletoTarjetas";

/**
 * Una promoción: foto si la tiene, la insignia del admin, título, texto y contraetiqueta. Los
 * paquetes llevan además «Reservar con este paquete», que abre la reserva con él ya elegido.
 */
export function TarjetaPromocion({ promocion: p, nivelTitulo = 3 }: { promocion: Promotion; nivelTitulo?: 2 | 3 | 4 }) {
	const Titulo = `h${nivelTitulo}` as const;
	const antes = formatearPrecio(p.originalPrice);
	const ahora = formatearPrecio(p.discountedPrice);
	const hasta = formatearDia(p.endDate);
	const pares: ParContraetiqueta[] = [];
	if (antes && ahora && antes !== ahora) pares.push({ rotulo: "Antes", valor: <s className="text-texto-tenue">{antes}</s> });
	if (ahora) pares.push({ rotulo: "Precio", valor: ahora });
	if (hasta) pares.push({ rotulo: "Hasta el", valor: hasta, tipo: "texto" });
	return (
		<article className="marco-etiqueta flex h-full flex-col" aria-labelledby={`promo-${p.id}`}>
			<div className="marco-etiqueta__interior esquinas-imprenta flex flex-1 flex-col gap-(--espacio-md) p-(--espacio-lg)">
			<span aria-hidden="true" className="esquinas-imprenta__cruz" />
			{p.imageUrl && (
				<div className="lamina-fotografia aspect-[3/2]">
					<Imagen src={p.imageUrl} decorativa fill sizes="(min-width: 48rem) 30vw, 100vw" className="object-cover" />
				</div>
			)}
			{p.badge && (
				<div>
					<Insignia tono="acento">{p.badge}</Insignia>
				</div>
			)}
			<Titulo id={`promo-${p.id}`} className="m-0 font-titulos text-(length:--texto-titulo-3) font-medium leading-[1.2] [text-wrap:balance]">
				{p.title}
			</Titulo>
			{p.description && <p className="m-0 text-(length:--texto-pequeno) leading-[1.5] text-texto-secundario [text-wrap:pretty]">{p.description}</p>}
			{pares.length > 0 && <Contraetiqueta pares={pares} sinFileteFinal className="mt-auto" />}
			{tipoPaquete(p) && (
				<BotonEnlace href={`/reservations?paquete=${p.id}`} variante="secundario" icono={<CalendarDays />} className={pares.length > 0 ? undefined : "mt-auto"} aria-describedby={`promo-${p.id}`} data-prueba="reservar-paquete">
					Reservar con este paquete
				</BotonEnlace>
			)}
			</div>
		</article>
	);
}

/** Promociones de temporada y cada tipo de paquete en su propio bloque, con su título y un filete. */
export function ListaPromociones({ promociones, nivelTitulo = 3 }: { promociones: Promotion[]; nivelTitulo?: 2 | 3 }) {
	const Titulo = `h${nivelTitulo}` as const;
	const grupos = agruparPromociones(promociones);
	return (
		<div className="flex flex-col gap-(--espacio-2xl)" data-prueba="promociones-landing">
			{grupos.map((g) => (
				<section key={g.titulo} aria-labelledby={`grupo-${g.tipo ?? "temporada"}`} className="flex flex-col gap-(--espacio-lg)" data-prueba={`grupo-${g.tipo ?? "temporada"}`}>
					{/* Con un solo grupo, el título de la sección ya basta. */}
					<Titulo id={`grupo-${g.tipo ?? "temporada"}`} className={grupos.length > 1 ? "m-0 flex items-center gap-(--espacio-sm) border-b border-borde-sutil pb-(--espacio-sm) font-titulos text-(length:--texto-titulo-2) font-normal" : "solo-lectores"}>
						<span aria-hidden="true" className="rombo-acento" />
						{g.titulo}
					</Titulo>
					<ul aria-labelledby={`grupo-${g.tipo ?? "temporada"}`} className="m-0 grid list-none grid-cols-1 gap-(--espacio-xl) p-0 md:grid-cols-2 lg:grid-cols-3">
						{g.promociones.map((p) => (
							<li key={p.id}>
								<TarjetaPromocion promocion={p} nivelTitulo={(nivelTitulo + 1) as 3 | 4} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

/**
 * «Promociones» (`#promociones`, PLAN 4.6, D-19): las vigentes del API (activas y dentro de sus
 * fechas), todas, sin el emoji ni el degradado de color del diseño anterior. Enlace a
 * `/promociones` (D-08). Sin datos, el error cálido; sin vigentes, una frase honesta.
 */
export function PromocionesLanding({ promociones, error, cargando = false }: { promociones: Promotion[]; error?: ReactNode; cargando?: boolean }) {
	return (
		<SeccionLanding id="promociones" lote={3} edicion="Temporada" rotulo="Promociones" titulo={<TextoSitio campo="promocionesTitulo" porDefecto="Para esta temporada" />} entradilla={<TextoSitio campo="promocionesEntradilla" porDefecto="Las propuestas vigentes de la casa." />}>
			{cargando ? (
				<EsqueletoTarjetas columnas="md:grid-cols-3" cuantas={3} />
			) : (
				error ??
				(promociones.length > 0 ? (
					<ListaPromociones promociones={promociones} />
				) : (
					<p className="m-0 flex items-center gap-(--espacio-sm) text-texto-secundario" data-prueba="promociones-vacias">
						<span aria-hidden="true" className="rombo-acento" />
						Ahora mismo no hay promociones vigentes.
					</p>
				))
			)}
		</SeccionLanding>
	);
}
