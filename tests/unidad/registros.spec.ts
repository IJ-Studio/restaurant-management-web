import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Regla de registros (G-07): fuera de `lib/registro/registrar-error.ts`, el código de la web no usa
 * `console.*`; todo pasa por `registrarError` (contexto + mensaje ≤ 200), sin cuerpos, tokens ni
 * datos personales. Única excepción: el aviso de desarrollo de `Imagen` sin texto alternativo.
 */
const RAIZ = process.cwd();
const CARPETAS = ["app", "lib", "features", "hooks", "components", "config", "utils"];
const PERMITIDOS = new Set(["lib/registro/registrar-error.ts", "components/ui/Imagen.tsx"]);

const archivos = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const ruta = join(dir, e.name);
		if (e.isDirectory()) return e.name === "node_modules" ? [] : archivos(ruta);
		return /\.(ts|tsx)$/.test(e.name) && !/\.(spec|test)\.tsx?$/.test(e.name) ? [ruta] : [];
	});
const codigo = CARPETAS.flatMap((c) => {
	try {
		return archivos(join(RAIZ, c));
	} catch {
		return [];
	}
}).map((ruta) => ({ ruta: relative(RAIZ, ruta), texto: readFileSync(ruta, "utf8") }));

test("sin console.* fuera de registrarError", () => {
	const con = codigo.filter(({ ruta, texto }) => !PERMITIDOS.has(ruta) && /\bconsole\.(log|error|warn|info|debug)\(/.test(texto)).map((a) => a.ruta);
	expect(con).toEqual([]);
});

test("registrarError nunca recibe cuerpos, tokens ni datos personales", () => {
	const sensible = /registrarError\([^)]*\b(errorData|body|cuerpo|token|password|contrasena|email|correo|telefono|phone)\b/;
	const con = codigo.filter(({ texto }) => sensible.test(texto)).map((a) => a.ruta);
	expect(con).toEqual([]);
});

test("el aviso de Imagen solo existe en desarrollo y no lleva la URL", () => {
	const imagen = codigo.find((a) => a.ruta === "components/ui/Imagen.tsx")!.texto;
	expect(imagen).toMatch(/process\.env\.NODE_ENV !== "production"[^\n]*\n[^\n]*\n?\s*console\.warn\("[^"]*"\);/);
});
