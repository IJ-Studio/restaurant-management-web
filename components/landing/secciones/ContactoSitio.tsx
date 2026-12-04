"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { restaurantConfig } from "@/config/restaurant.config";
import { enlaceWhatsApp } from "@/lib/contacto/whatsapp";
import { pedirSitio } from "@/lib/publico/sitio-cliente";

/** Teléfono del restaurante: el que guarda el administrador (`/sitio`) o el de la configuración. */
export function TelefonoSitio({ porDefecto }: { porDefecto: string }) {
	const [tel, setTel] = useState(porDefecto);
	useEffect(() => {
		void pedirSitio().then((s) => s?.telefono && setTel(s.telefono));
	}, []);
	return (
		<a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className="enlace-subrayado">
			{tel}
		</a>
	);
}

/** Dirección que guarda el administrador (`/sitio`); mientras llega o si falla, la de la configuración. */
export function useDireccionSitio(porDefecto: string = restaurantConfig.contact.address) {
	const [direccion, setDireccion] = useState(porDefecto);
	useEffect(() => {
		void pedirSitio().then((s) => s?.direccion && setDireccion(s.direccion));
	}, []);
	return direccion;
}

/** La dirección en texto. `corta`: solo las dos primeras partes («Calle y número, Colonia»). */
export function DireccionSitio({ corta = false }: { corta?: boolean }) {
	const direccion = useDireccionSitio();
	return <>{corta ? direccion.split(", ").slice(0, 2).join(", ") : direccion}</>;
}

/** «Cómo llegar»: el enlace del mapa fijo mientras la dirección sea la de siempre; si cambia, la busca. */
export function BotonComoLlegar() {
	const { address, googleMaps } = restaurantConfig.contact;
	const direccion = useDireccionSitio();
	const href = direccion === address ? googleMaps : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`;
	return (
		<BotonEnlace href={href} variante="secundario" icono={<MapPin />} target="_blank" rel="noopener noreferrer">
			Cómo llegar
			<span className="solo-lectores"> (abre el mapa en otra pestaña)</span>
		</BotonEnlace>
	);
}

/** Enlace a WhatsApp con el número del administrador o el de la configuración; sin número, nada. */
export function WhatsAppSitio({ porDefecto, mensaje }: { porDefecto: string; mensaje: string }) {
	const [numero, setNumero] = useState(porDefecto);
	useEffect(() => {
		void pedirSitio().then((s) => s?.whatsapp && setNumero(s.whatsapp));
	}, []);
	const enlace = enlaceWhatsApp(numero, mensaje);
	if (!enlace) return <span className="text-texto-secundario">Por ahora, solo por teléfono.</span>;
	return (
		<a href={enlace} target="_blank" rel="noopener noreferrer" className="enlace-subrayado">
			Escríbenos<span className="solo-lectores"> por WhatsApp (abre en otra pestaña)</span>
		</a>
	);
}
