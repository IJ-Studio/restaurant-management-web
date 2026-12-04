// Genera la imagen de la tarjeta al compartir el enlace (Open Graph y X): app/opengraph-image.jpg
// y su copia app/twitter-image.jpg, de 1200 × 630, JPEG sRGB de 300 KB como máximo.
// Uso, desde la raíz del repo: `node tools/og/generar.mjs` (requiere `pnpm exec playwright install chromium`).
// La foto es la de portada de config/restaurant.config.ts (la original, sin el recorte); el logo, el de
// components/marca/trazados.ts. Plantilla: tools/og/plantilla.html. No forma parte del build.
import { copyFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { restaurantConfig } from "../../config/restaurant.config.ts";
import { LOGO } from "../../components/marca/trazados.ts";

// sharp llega con next (no es dependencia directa del repo).
const sharp = createRequire(import.meta.resolve("next/package.json"))("sharp");

const MAX_BYTES = 300 * 1024;
const raiz = new URL("../../", import.meta.url);
const foto = `https://res.cloudinary.com/dcb1tspbj/image/upload/${restaurantConfig.images.portada}`;

const navegador = await chromium.launch();
try {
	const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
	await pagina.goto(new URL("tools/og/plantilla.html", raiz).href);
	await pagina.evaluate(
		async ({ foto, logo }) => {
			const svg = document.getElementById("logo");
			svg.setAttribute("viewBox", logo.viewBox);
			svg.querySelector("path").setAttribute("d", logo.d);
			const img = document.getElementById("foto");
			img.src = foto;
			await img.decode();
			await document.fonts.ready;
		},
		{ foto, logo: LOGO },
	);
	const png = await pagina.screenshot({ type: "png" });

	// La calidad más alta que quepa en el límite; mozjpeg con 4:4:4 evita bandas en el degradado.
	let jpeg;
	for (let calidad = 92; calidad >= 60; calidad -= 2) {
		jpeg = await sharp(png).jpeg({ quality: calidad, mozjpeg: true, chromaSubsampling: "4:4:4" }).withIccProfile("srgb").toBuffer();
		if (jpeg.length <= MAX_BYTES) {
			console.log(`calidad ${calidad}: ${(jpeg.length / 1024).toFixed(1)} KB`);
			break;
		}
	}
	if (jpeg.length > MAX_BYTES) throw new Error(`La imagen pesa ${jpeg.length} bytes, más de ${MAX_BYTES}.`);

	const destino = fileURLToPath(new URL("app/opengraph-image.jpg", raiz));
	await writeFile(destino, jpeg);
	await copyFile(destino, fileURLToPath(new URL("app/twitter-image.jpg", raiz)));
	console.log("Escrita app/opengraph-image.jpg y su copia app/twitter-image.jpg");
} finally {
	await navegador.close();
}
