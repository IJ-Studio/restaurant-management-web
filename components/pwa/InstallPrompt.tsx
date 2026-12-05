"use client";

import { useEffect, useRef, useState } from "react";
import { Share, X } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { instalar } from "@/lib/pwa/instalacion";
import { useInstalacion } from "@/lib/pwa/useInstalacion";

const DISMISS_KEY = "pwa-install-dismissed";
/** Tiempo a la vista antes de ocultarse solo; la opción sigue en el menú lateral. */
export const SEGUNDOS_A_LA_VISTA = 8;
/** Instalada, la app es el mismo sitio: sin red solo abre lo que ya guardó. */
export const AVISO_SIN_CONEXION = "Sin conexión solo cargarán algunos apartados.";

// El aviso cerrado (u ocultado solo) no vuelve en la visita (PLAN 2.15: sin localStorage).
let descartado = false;

/** Retira el valor que guardaban las versiones anteriores. */
function retirarClaveAntigua() {
	try {
		localStorage.removeItem(DISMISS_KEY);
	} catch {
		/* almacenamiento no disponible: no hay nada que retirar */
	}
}

/**
 * Aviso compacto para instalar la app: una línea de texto, «Instalar» y cerrar. Se oculta solo a
 * los pocos segundos (no mientras se toca o tiene el foco) y la opción queda en el menú lateral
 * («Instalar la app»). En iOS Safari explica cómo agregarla a inicio.
 */
export default function InstallPrompt() {
	const modo = useInstalacion();
	const [oculto, setOculto] = useState(descartado);
	const enUso = useRef(false);
	// Al soltarlo, el conteo vuelve a empezar.
	const [reinicio, setReinicio] = useState(0);
	const soltar = () => {
		enUso.current = false;
		setReinicio((n) => n + 1);
	};

	useEffect(retirarClaveAntigua, []);

	useEffect(() => {
		if (!modo || oculto) return;
		const t = window.setTimeout(() => {
			if (enUso.current) return;
			descartado = true;
			setOculto(true);
		}, SEGUNDOS_A_LA_VISTA * 1000);
		return () => window.clearTimeout(t);
	}, [modo, oculto, reinicio]);

	const cerrar = () => {
		descartado = true;
		setOculto(true);
	};

	if (!modo || oculto) return null;

	return (
		<div
			role="dialog"
			aria-label="Instalar aplicación"
			onPointerEnter={() => (enUso.current = true)}
			onPointerLeave={soltar}
			onFocus={() => (enUso.current = true)}
			onBlur={soltar}
			className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-sm flex-wrap items-center gap-x-2 rounded-tarjeta border border-borde-sutil bg-superficie-elevada py-2 ps-3 pe-1 text-texto-principal shadow-flotante sm:inset-x-auto sm:right-6"
		>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img src="/icons/icon-192.png" alt="" width={32} height={32} className="hidden shrink-0 rounded-control sm:block" />
			<p className="m-0 min-w-0 flex-1 text-(length:--texto-pequeno) leading-snug">
				<span className="font-semibold">Instala el sitio como app</span>
				{modo === "ios" && (
					<span className="text-texto-secundario">
						{" "}
						con <Share className="inline size-4 align-text-bottom" aria-label="Compartir" /> y «Agregar a inicio»
					</span>
				)}
				.
			</p>
			{modo === "nativo" && (
				<Boton
					tamano="compacto"
					onClick={async () => {
						await instalar();
						cerrar();
					}}
					className="shrink-0"
				>
					Instalar
				</Boton>
			)}
			<Boton variante="fantasma" tamano="compacto" soloIcono icono={<X />} onClick={cerrar} className="shrink-0">
				Cerrar
			</Boton>
			{/* Renglón propio a todo lo ancho: junto a los botones se partía en cuatro líneas a 390 px. */}
			<p className="m-0 basis-full pe-2 text-(length:--texto-pequeno) leading-snug text-texto-secundario">{AVISO_SIN_CONEXION}</p>
		</div>
	);
}
