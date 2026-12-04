import { createRequire } from "node:module";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { restaurantConfig } from "../../config/restaurant.config";

// Tarjeta al compartir el enlace (WhatsApp, Facebook, X): metadatos del HTML de servidor, tal como
// los lee un rastreador que no ejecuta JavaScript, y la imagen estática que enlazan.
const RASTREADOR = { "user-agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)" };
// sharp llega con next (no es dependencia directa del repo).
const deNext = createRequire(createRequire(import.meta.url).resolve("next/package.json"));
const sharp = deNext("sharp") as (b: Buffer) => { metadata(): Promise<{ width?: number; height?: number; format?: string }> };

async function metas(request: APIRequestContext, ruta: string) {
	const html = await (await request.get(ruta, { headers: RASTREADOR })).text();
	const valores = new Map<string, string>();
	for (const [etiqueta] of html.matchAll(/<meta\s[^>]*>/g)) {
		const clave = /(?:property|name)="([^"]+)"/.exec(etiqueta)?.[1];
		const contenido = /content="([^"]*)"/.exec(etiqueta)?.[1];
		if (clave && contenido !== undefined && !valores.has(clave)) valores.set(clave, contenido.replaceAll("&amp;", "&"));
	}
	return valores;
}

test("la portada lleva la tarjeta completa de Open Graph y X", async ({ request }) => {
	const m = await metas(request, "/");
	const { seo, siteUrl, name } = restaurantConfig;
	expect(m.get("og:title")).toBe(seo.title);
	expect(m.get("og:description")).toBe(seo.description);
	expect(m.get("og:url")).toBe(siteUrl);
	expect(m.get("og:site_name")).toBe(name);
	expect(m.get("og:locale")).toBe("es_MX");
	expect(m.get("og:type")).toBe("website");
	expect(m.get("og:image")).toMatch(new RegExp(`^${siteUrl}/opengraph-image\\.jpg`));
	expect(m.get("og:image:width")).toBe("1200");
	expect(m.get("og:image:height")).toBe("630");
	expect(m.get("og:image:alt")).toBeTruthy();
	expect(m.get("twitter:card")).toBe("summary_large_image");
	expect(m.get("twitter:image")).toMatch(new RegExp(`^${siteUrl}/twitter-image\\.jpg`));
});

test("la imagen de la tarjeta es un JPEG de 1200 × 630 y 300 KB como máximo", async ({ request }) => {
	const m = await metas(request, "/");
	for (const clave of ["og:image", "twitter:image"]) {
		// La URL es la de producción; se pide la misma ruta a este servidor.
		const url = new URL(m.get(clave)!);
		const r = await request.get(url.pathname + url.search);
		expect(r.status()).toBe(200);
		expect(r.headers()["content-type"]).toBe("image/jpeg");
		const cuerpo = await r.body();
		expect(cuerpo.length).toBeLessThanOrEqual(300 * 1024);
		const { width, height, format } = await sharp(cuerpo).metadata();
		expect({ width, height, format }).toEqual({ width: 1200, height: 630, format: "jpeg" });
	}
});

test("el acceso no hereda la tarjeta de la portada", async ({ request }) => {
	const m = await metas(request, "/login");
	expect(m.get("og:image")).toBeUndefined();
	expect(m.get("og:title")).toBeUndefined();
	expect(m.get("twitter:card")).toBeUndefined();
});
