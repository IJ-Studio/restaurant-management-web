"use client";

import { useEffect, useState } from "react";
import type { SeleccionLanding } from "./seleccion-platos";
import { pedirSitio, type SitioPublico } from "./sitio-cliente";

/**
 * `/sitio` para los componentes de la landing. Dentro del marco de Administración → Sitio web
 * (`/?vista=previa`) manda el borrador sin guardar, que llega por `postMessage` del mismo origen.
 */
export type BorradorSitio = SitioPublico & { landing: SeleccionLanding };
export const MENSAJE_LISTO = "sitio-listo";
export const MENSAJE_BORRADOR = "sitio-borrador";

let borrador: BorradorSitio | null = null;
const oyentes = new Set<() => void>();
let escuchando = false;

function escucharBorrador() {
	if (escuchando || window.parent === window || new URLSearchParams(window.location.search).get("vista") !== "previa") return;
	escuchando = true;
	window.addEventListener("message", (e) => {
		if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.tipo !== MENSAJE_BORRADOR) return;
		borrador = e.data.sitio as BorradorSitio;
		oyentes.forEach((avisar) => avisar());
	});
}

export function useBorradorSitio() {
	const [valor, setValor] = useState<BorradorSitio | null>(null);
	useEffect(() => {
		escucharBorrador();
		const avisar = () => setValor(borrador);
		oyentes.add(avisar);
		avisar();
		// Cada componente que aparece vuelve a pedirlo: el panel contesta con el borrador actual.
		if (escuchando && !borrador) window.parent.postMessage({ tipo: MENSAJE_LISTO }, window.location.origin);
		return () => {
			oyentes.delete(avisar);
		};
	}, []);
	return valor;
}

export function useSitio(): SitioPublico | null {
	const enVivo = useBorradorSitio();
	const [guardado, setGuardado] = useState<SitioPublico | null>(null);
	useEffect(() => {
		let vivo = true;
		void pedirSitio().then((s) => vivo && setGuardado(s));
		return () => {
			vivo = false;
		};
	}, []);
	return enVivo ?? guardado;
}
