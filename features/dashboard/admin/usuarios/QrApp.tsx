"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Smartphone } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { APP_OPERACIONES } from "@/config/app-operaciones";
import { registrarError } from "@/lib/registro/registrar-error";

const ENLACE_APP_ANDROID = APP_OPERACIONES.enlaceAndroid;

/** QR para que el personal descargue la app de Android: lo escanea con la cámara del teléfono. */
export function QrApp() {
	const [abierto, setAbierto] = useState(false);
	const [svg, setSvg] = useState<string | null>(null);

	useEffect(() => {
		if (!abierto || svg) return;
		QRCode.toString(ENLACE_APP_ANDROID, { type: "svg", margin: 2, errorCorrectionLevel: "M" })
			.then(setSvg)
			.catch((e: unknown) => registrarError(e, "usuarios: QR de la app"));
	}, [abierto, svg]);

	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={setAbierto}
			titulo="App de Android"
			descripcion="Escanéalo con la cámara del teléfono para descargar la app desde Google Play. Se entra con la misma cuenta del sistema."
			disparador={
				<Boton variante="secundario" icono={<Smartphone />}>
					App de Android
				</Boton>
			}
		>
			<div className="flex flex-col items-center gap-(--espacio-md)">
				{/* El QR lleva su propio fondo blanco: se lee igual en el tema oscuro. */}
				{svg ? (
					<div role="img" aria-label="Código QR para descargar la app de Android" className="w-56 rounded-tarjeta bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
				) : (
					<div className="size-56 animate-pulse rounded-tarjeta bg-superficie" aria-hidden="true" />
				)}
				<a href={ENLACE_APP_ANDROID} target="_blank" rel="noopener noreferrer" className="enlace-subrayado text-(length:--texto-pequeno) break-all text-center">
					Abrir en Google Play
				</a>
			</div>
		</Dialogo>
	);
}
