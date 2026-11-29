import { test, expect } from "@playwright/test";

/**
 * Textos de la landing contra el API local: el admin cambia el título del menú y la frase final de
 * «Nosotros» en Sitio web, la landing los muestra tal cual (sin pasarlos a mayúsculas) y, al vaciarlos,
 * vuelve el texto de siempre. Deja los textos como estaban. Solo contra el API local.
 */
const API = process.env.API_URL ?? "http://localhost:10000";
test.skip(!/^http:\/\/(localhost|127\.0\.0\.1)/.test(API), "solo contra el API local");
test.setTimeout(180_000);

test("el admin edita textos de las secciones y la landing los muestra tal cual", async ({ page }) => {
	await page.goto("/login");
	await page.getByLabel("Correo").fill("admin@prueba.local");
	await page.getByLabel("Contraseña").fill(process.env.CLAVE_PRUEBAS ?? "Prueba#2026");
	await page.getByRole("button", { name: "Iniciar sesión" }).click();
	await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
	const main = page.locator("main");
	const guardar = async () => {
		await main.getByRole("button", { name: "Guardar cambios" }).click();
		await expect(page.getByText("Sitio web guardado").first()).toBeVisible();
	};
	try {
		await page.goto("/dashboard/admin/sitio");
		await main.getByLabel(/^Título de «Menú»/).fill("Lo mejor de la casa");
		await main.getByLabel(/^Frase final de «Nosotros»/).fill("Te esperamos con la mesa puesta.");
		await guardar();

		await page.goto("/");
		// La sección del menú llega por streaming: se espera la real (el esqueleto comparte el id).
		await expect(page.locator('[data-prueba="platos-menu"]')).toBeVisible();
		await expect(page.locator("#menu-titulo")).toHaveText("Lo mejor de la casa");
		await expect(page.locator("#nosotros")).toContainText("Te esperamos con la mesa puesta.");
		await expect(page.locator("#reservas-titulo")).toHaveText("Tu mesa, a tu hora");
	} finally {
		await page.goto("/dashboard/admin/sitio");
		await main.getByLabel(/^Título de «Menú»/).fill("");
		await main.getByLabel(/^Frase final de «Nosotros»/).fill("");
		await guardar();
	}
	await page.goto("/");
	await expect(page.locator('[data-prueba="platos-menu"]')).toBeVisible();
	await expect(page.locator("#menu-titulo")).toHaveText("Platos de la casa");
});
