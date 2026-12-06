"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { IconoQr } from "@/components/ui/iconos";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { clasesBoton } from "@/components/ui/estilos-boton";
import { registrarError } from "@/lib/registro/registrar-error";

/** Enlace del QR de una mesa: solo lleva su id; la carta lo traduce a la mesa al abrirlo. */
export const enlaceMesa = (origen: string, id: number) => `${origen}/menu?mesa=${id}`;

/**
 * QR de una mesa para imprimir y pegar en ella. La cámara del teléfono abre la carta con esa mesa
 * ya elegida, así el cliente no tiene que saber su número.
 */
export function QrMesa({ id, numero }: { id: number; numero: string }) {
	const [abierto, setAbierto] = useState(false);
	const [svg, setSvg] = useState<string | null>(null);
	const enlace = typeof window === "undefined" ? "" : enlaceMesa(window.location.origin, id);

	useEffect(() => {
		if (!abierto || !enlace) return;
		QRCode.toString(enlace, { type: "svg", margin: 2, errorCorrectionLevel: "M" })
			.then(setSvg)
			.catch((e: unknown) => registrarError(e, "mesas admin: QR"));
	}, [abierto, enlace]);

	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={setAbierto}
			titulo={`QR de la mesa ${numero}`}
			descripcion="Imprímelo y pégalo en la mesa: al escanearlo, la carta se abre con esta mesa elegida."
			disparador={
				<Boton variante="secundario" tamano="compacto" soloIcono icono={<IconoQr />}>
					{`QR de la mesa ${numero}`}
				</Boton>
			}
			pie={
				svg && (
					<a
						href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
						download={`qr-mesa-${numero}.svg`}
						className={clasesBoton({ variante: "secundario" })}
					>
						<Download aria-hidden="true" />
						Descargar QR
					</a>
				)
			}
		>
			<div className="flex flex-col items-center gap-(--espacio-md)">
				{/* El QR lleva su propio fondo blanco: se lee igual en el tema oscuro. */}
				{svg ? (
					<div role="img" aria-label={`Código QR de la mesa ${numero}`} className="w-56 rounded-tarjeta bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} data-prueba="qr-mesa" />
				) : (
					<div className="size-56 animate-pulse rounded-tarjeta bg-superficie" aria-hidden="true" />
				)}
				<p className="m-0 break-all text-center text-(length:--texto-pequeno) text-texto-secundario">{enlace}</p>
			</div>
		</Dialogo>
	);
}
