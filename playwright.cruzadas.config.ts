import { defineConfig } from "@playwright/test";

// Pruebas cruzadas web ↔ API (X-03, X-04, X-08) sin navegador: los esquemas y formatos de la web
// contra el API local real. La parte de la móvil y cómo se unen: scripts/cruzadas/LEEME.md.
//   CRUZADAS_API_URL=http://localhost:10100 CRUZADAS_SALIDA=/carpeta pnpm test:cruzadas
export default defineConfig({
	testDir: "./tests/cruzadas",
	outputDir: "./test-results/cruzadas",
	reporter: [["list"]],
	workers: 1,
	timeout: 240_000,
	projects: [{ name: "cruzadas" }],
});
