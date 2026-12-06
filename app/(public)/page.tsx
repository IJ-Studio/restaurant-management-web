import { Suspense } from "react";
import type { Metadata } from "next";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { MenuLanding } from "@/components/landing/secciones/MenuLanding";
import { Nosotros } from "@/components/landing/secciones/Nosotros";
import { Pedir } from "@/components/landing/secciones/Pedir";
import { PromocionesLanding } from "@/components/landing/secciones/PromocionesLanding";
import { Reservas } from "@/components/landing/secciones/Reservas";
import { Visitanos } from "@/components/landing/secciones/Visitanos";
import { MenuEnVivo, NosotrosEnVivo } from "@/components/landing/secciones/PlatosEnVivo";
import { Portada } from "@/components/landing/secciones/Portada";
import { ReintentarSeccion } from "@/components/landing/secciones/ReintentarSeccion";
import { obtenerCarta, obtenerPromociones, obtenerSeleccionLanding, type CategoriaCarta, type Resultado } from "@/lib/publico/datos-landing";
import { seleccionarPlatos, type SeleccionLanding } from "@/lib/publico/seleccion-platos";
import type { Promotion } from "@/features/shared/data/promotions";
import { restaurantConfig } from "@/config/restaurant.config";

// Metadatos de la portada (D-17): la propuesta de PRODUCT.md, sin datos que no estén en la configuración.
export const metadata: Metadata = {
	// Sin openGraph propio: así hereda entera la tarjeta del layout raíz (un openGraph aquí la reemplazaría).
	title: { absolute: restaurantConfig.seo.title },
	description: restaurantConfig.seo.description,
};

/**
 * Landing de una sola página (PLAN 4.2, D-19). Componente de servidor: pide la carta y las
 * promociones en paralelo y sin caché. La portada y las secciones sin datos salen al momento
 * (la foto de portada, su precarga y el LCP no esperan al API); cada sección con datos espera en
 * su propio `Suspense`, con esqueletos del mismo tamaño, y muestra su parte real o su error cálido.
 */
export default async function Inicio({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
	// `?vista=previa`: el marco de Administración → Sitio web, con los platillos en vivo.
	const previa = (await searchParams).vista === "previa";
	// Las dos peticiones empiezan ya, en paralelo; cada sección espera solo a la suya.
	const carta = obtenerCarta();
	const seleccion = obtenerSeleccionLanding();
	const promociones = obtenerPromociones();
	return (
		<>
			<Portada />
			<Suspense fallback={<Nosotros galeria={[]} />}>
				<NosotrosConDatos carta={carta} seleccion={seleccion} previa={previa} />
			</Suspense>
			<Suspense fallback={<MenuLanding platos={[]} cargando />}>
				<MenuConDatos carta={carta} seleccion={seleccion} previa={previa} />
			</Suspense>
			<Suspense fallback={<PromocionesLanding promociones={[]} cargando />}>
				<PromocionesConDatos promociones={promociones} />
			</Suspense>
			<Reservas />
			<Pedir />
			<Visitanos />
		</>
	);
}

type ConDatos = { carta: Promise<Resultado<CategoriaCarta[]>>; seleccion: Promise<SeleccionLanding>; previa: boolean };
const platosDe = (carta: Resultado<CategoriaCarta[]>, seleccion: SeleccionLanding) => seleccionarPlatos(carta.estado === "ok" ? carta.datos : [], seleccion);

async function NosotrosConDatos({ carta, seleccion, previa }: ConDatos) {
	if (previa) {
		const r = await carta;
		return <NosotrosEnVivo carta={r.estado === "ok" ? r.datos : []} seleccion={await seleccion} />;
	}
	return <Nosotros galeria={platosDe(await carta, await seleccion).galeria} />;
}

async function MenuConDatos({ carta, seleccion, previa }: ConDatos) {
	const resultado = await carta;
	const elegidos = await seleccion;
	if (previa && resultado.estado === "ok") return <MenuEnVivo carta={resultado.datos} seleccion={elegidos} />;
	return (
		<MenuLanding
			platos={platosDe(resultado, elegidos).menu}
			error={
				resultado.estado === "error" ? (
					<ReintentarSeccion
						titulo="No pudimos traer la carta"
						descripcion="A veces tarda un poco más de la cuenta. Vuelve a intentarlo o llámanos."
						accion={
							<BotonEnlace href={restaurantConfig.contact.phoneHref} variante="fantasma">
								Llamar al restaurante
							</BotonEnlace>
						}
					/>
				) : undefined
			}
		/>
	);
}

async function PromocionesConDatos({ promociones }: { promociones: Promise<Resultado<Promotion[]>> }) {
	const resultado = await promociones;
	return (
		<PromocionesLanding
			promociones={resultado.estado === "ok" ? resultado.datos : []}
			error={resultado.estado === "error" ? <ReintentarSeccion titulo="No pudimos traer las promociones" descripcion="Vuelve a intentarlo en un momento." /> : undefined}
		/>
	);
}
