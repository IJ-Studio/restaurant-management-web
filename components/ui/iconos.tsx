import type { SVGProps } from "react";

/**
 * Iconos que Lucide no trae: WhatsApp (marca) y un QR cuadrado clásico. Heredan el color del texto
 * (`currentColor`) y el tamaño del botón; son decorativos (el botón lleva el nombre).
 */
type Props = SVGProps<SVGSVGElement>;

export function IconoWhatsApp(props: Props) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false" {...props}>
			<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
		</svg>
	);
}

/** QR cuadrado clásico: tres marcadores en las esquinas y módulos sueltos. */
export function IconoQr(props: Props) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false" {...props}>
			{/* Marcadores: marco de 7×7 con centro de 3×3. */}
			<path fillRule="evenodd" d="M2 2h7v7H2V2Zm2 2v3h3V4H4Zm-1 0Z" />
			<path d="M5 5h1v1H5z" />
			<path fillRule="evenodd" d="M15 2h7v7h-7V2Zm2 2v3h3V4h-3Z" />
			<path d="M18 5h1v1h-1z" />
			<path fillRule="evenodd" d="M2 15h7v7H2v-7Zm2 2v3h3v-3H4Z" />
			<path d="M5 18h1v1H5z" />
			{/* Módulos de datos. */}
			<path d="M11 2h2v2h-2zM11 6h2v3h-2zM11 11h3v2h-3zM2 11h2v2H2zM6 11h3v2H6zM16 11h2v2h-2zM20 11h2v2h-2zM11 15h2v2h-2zM15 15h3v2h-3zM20 15h2v2h-2zM11 19h2v3h-2zM15 19h2v3h-2zM19 19h3v3h-3z" />
		</svg>
	);
}
