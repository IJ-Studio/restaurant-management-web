/**
 * Fotos y contacto que administra el restaurante (P1.5, `GET /sitio`, público), pedidos una sola vez
 * en el navegador. Si falla, `null` y la página sigue con lo de la configuración.
 */
/** Textos de la landing que se editan en Administración → Sitio web (los mismos campos que el API). */
export const CAMPOS_TEXTO = [
	"titulo",
	"subtitulo",
	"nosotrosTitulo",
	"nosotrosEntradilla",
	"nosotros",
	"nosotrosCierre",
	"menuTitulo",
	"menuEntradilla",
	"promocionesTitulo",
	"promocionesEntradilla",
	"reservasTitulo",
	"reservasEntradilla",
	"pedirTitulo",
	"pedirEntradilla",
	"visitanosTitulo",
	"visitanosEntradilla",
] as const;
export type CampoTexto = (typeof CAMPOS_TEXTO)[number];
export type TextosSitio = Record<CampoTexto, string | null>;
export interface SitioPublico {
	portada: { url: string; alt: string }[];
	login: string | null;
	registro: string | null;
	colorRespaldo: string | null;
	telefono: string | null;
	whatsapp: string | null;
	/** Dirección del restaurante en una línea; la cambia el admin en Sitio web. */
	direccion: string | null;
	textos: TextosSitio;
}

let pendiente: Promise<SitioPublico | null> | null = null;

export function pedirSitio(): Promise<SitioPublico | null> {
	pendiente ??= (async () => {
		try {
			const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
			const r = await fetch(`${api}/sitio`, { headers: { Accept: "application/json" } });
			if (!r.ok) return null;
			const d = (await r.json()) as Partial<SitioPublico>;
			const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
			return {
				portada: Array.isArray(d.portada) ? d.portada.filter((f) => texto(f?.url)).map((f) => ({ url: f.url, alt: f.alt ?? "" })) : [],
				login: texto((d.login as unknown as { url?: string } | null)?.url),
				registro: texto((d.registro as unknown as { url?: string } | null)?.url),
				colorRespaldo: texto(d.colorRespaldo),
				telefono: texto(d.telefono),
				whatsapp: texto(d.whatsapp),
				direccion: texto(d.direccion),
				textos: Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, texto(d.textos?.[c])])) as TextosSitio,
			};
		} catch {
			return null;
		}
	})();
	return pendiente;
}
