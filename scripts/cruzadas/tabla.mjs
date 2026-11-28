// Une los resultados de la web (tests/cruzadas) y de la móvil (cruzadas.integration.test.ts) en la
// tabla de X-04. Uso: node scripts/cruzadas/tabla.mjs <carpeta con web.json y movil.json>
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const web = JSON.parse(readFileSync(join(dir, "web.json"), "utf8"));
const movil = JSON.parse(readFileSync(join(dir, "movil.json"), "utf8"));
const celda = (r) => (r.bloquea ? `bloquea: ${r.mensaje}` : "deja pasar");
const api = (r) => `${r.api.status}${r.api.mensaje ? `: ${r.api.mensaje}` : ""}`;
console.log("| Entrada | Web (formulario) | Móvil (formulario) | API vía web | API vía móvil | ¿Coherente? |");
console.log("|---|---|---|---|---|---|");
for (const w of web) {
	const m = movil.find((x) => x.caso === w.caso);
	if (!m) throw new Error(`Falta en la móvil: ${w.caso}`);
	const rechaza = (r) => r.api.status >= 400;
	// Coherente: el servidor dice lo mismo por las dos rutas y ningún formulario deja pasar lo que el API rechaza.
	const ok = rechaza(w) === rechaza(m) && (!rechaza(w) || (w.bloquea && m.bloquea));
	console.log(`| ${w.caso} | ${celda(w)} | ${celda(m)} | ${api(w)} | ${api(m)} | ${ok ? "sí" : "**no**"} |`);
}
