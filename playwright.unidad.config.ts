import { defineConfig } from "@playwright/test";

// Pruebas unitarias sin navegador ni servidor (PLAN 3.1): `pnpm test:unidad`.
// No arrancan `next` ni abren navegadores, así que pueden ejecutarse en cualquier momento.
export default defineConfig({
	testDir: "./tests/unidad",
	// `next/link`, `next/image` y `next/navigation` no tienen extensión y el proyecto es ESM: con este
	// tsconfig las pruebas pueden importar componentes que los usan (barra lateral, tabla de la carta).
	tsconfig: "./tsconfig.unidad.json",
	outputDir: "./test-results/unidad",
	reporter: [["list"]],
	workers: 1,
	projects: [{ name: "unidad" }],
});
