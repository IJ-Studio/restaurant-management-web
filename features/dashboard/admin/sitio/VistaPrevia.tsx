"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { MENSAJE_BORRADOR, MENSAJE_LISTO, type BorradorSitio } from "@/lib/publico/useSitio";

/** Landing completa junto al editor, solo en computadora; refleja el borrador sin guardar. */
const ESCRITORIO = "(min-width: 1280px)";
function suscribir(avisar: () => void) {
	const m = window.matchMedia(ESCRITORIO);
	m.addEventListener("change", avisar);
	return () => m.removeEventListener("change", avisar);
}

export function VistaPrevia({ borrador }: { borrador: BorradorSitio }) {
	const escritorio = useSyncExternalStore(suscribir, () => window.matchMedia(ESCRITORIO).matches, () => false);
	const marco = useRef<HTMLIFrameElement>(null);
	const enviar = useCallback(() => {
		marco.current?.contentWindow?.postMessage({ tipo: MENSAJE_BORRADOR, sitio: borrador }, window.location.origin);
	}, [borrador]);

	useEffect(() => {
		enviar();
		const alRecibir = (e: MessageEvent) => {
			if (e.origin === window.location.origin && e.source === marco.current?.contentWindow && e.data?.tipo === MENSAJE_LISTO) enviar();
		};
		window.addEventListener("message", alRecibir);
		return () => window.removeEventListener("message", alRecibir);
	}, [enviar, escritorio]);

	if (!escritorio) return null;
	return (
		<aside aria-label="Vista previa de la página" className="sticky top-[calc(var(--alto-cabecera)+1rem)] flex h-[calc(100dvh-var(--alto-cabecera)-2rem)] min-w-0 flex-col gap-(--espacio-xs)">
			<p className="m-0 text-(length:--texto-pequeno) text-texto-secundario">Vista previa con los cambios sin guardar.</p>
			<iframe ref={marco} src="/?vista=previa" title="Vista previa de la página principal" onLoad={enviar} className="min-h-0 w-full flex-1 rounded-tarjeta border border-borde-sutil" />
		</aside>
	);
}
