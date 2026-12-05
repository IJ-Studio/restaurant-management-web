import { test, expect, type Page } from "@playwright/test";
import { simularApi } from "./utilidades/api-simulada";
import { archivoSesion } from "./roles";

// Aviso de instalar (PWA): compacto, se oculta solo y la opción queda en el menú lateral.
test.use({ viewport: { width: 390, height: 844 } });
const CLAVE = "elquijote:preferencias";
test.beforeEach(async ({ page }) => {
	await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [CLAVE, JSON.stringify({ v: 1 })]);
});

/** Simula el evento de Chromium que permite instalar; cuenta las veces que se abre el diálogo. */
async function ofrecerInstalacion(page: Page) {
	await page.evaluate(() => {
		const e = new Event("beforeinstallprompt") as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
		e.prompt = async () => {
			(window as unknown as { dialogos: number }).dialogos = ((window as unknown as { dialogos?: number }).dialogos ?? 0) + 1;
		};
		e.userChoice = Promise.resolve({ outcome: "dismissed" });
		window.dispatchEvent(e);
	});
}

test("aviso compacto, se oculta solo y «Instalar la app» sigue en el menú lateral", async ({ page }) => {
	await page.clock.install();
	await simularApi(page);
	await page.goto("/", { waitUntil: "load" });
	await page.waitForTimeout(500);
	await ofrecerInstalacion(page);

	const aviso = page.getByRole("dialog", { name: "Instalar aplicación" });
	await expect(aviso).toBeVisible();
	await expect(aviso).toContainText("Instala la app para pedir más rápido.");
	// Compacto: a 390 px cabe en una franja baja (antes, el texto se partía en 5 renglones).
	expect((await aviso.boundingBox())!.height).toBeLessThan(72);

	await page.clock.fastForward(9_000);
	await expect(aviso).toBeHidden();

	await page.getByRole("button", { name: "Abrir el menú" }).click();
	const opcion = page.getByRole("button", { name: "Instalar la app" });
	await expect(opcion).toBeVisible();
	await opcion.click();
	await expect.poll(() => page.evaluate(() => (window as unknown as { dialogos?: number }).dialogos)).toBe(1);
});

test("mientras la persona lo toca, no se oculta", async ({ page }) => {
	await page.clock.install();
	await simularApi(page);
	await page.goto("/", { waitUntil: "load" });
	await page.waitForTimeout(500);
	await ofrecerInstalacion(page);
	const aviso = page.getByRole("dialog", { name: "Instalar aplicación" });
	await aviso.getByRole("button", { name: "Instalar" }).focus();
	await page.clock.fastForward(9_000);
	await expect(aviso).toBeVisible();
	// Al soltarlo, vuelve a contar y se oculta.
	await page.locator("body").focus();
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.clock.fastForward(9_000);
	await expect(aviso).toBeHidden();
});

test("en los paneles del personal el aviso no habla de pedir comida", async ({ browser }) => {
	const contexto = await browser.newContext({ storageState: archivoSesion("admin"), viewport: { width: 390, height: 844 } });
	const page = await contexto.newPage();
	await simularApi(page);
	await page.goto("/dashboard/admin", { waitUntil: "load" });
	await page.waitForTimeout(500);
	await ofrecerInstalacion(page);
	const aviso = page.getByRole("dialog", { name: "Instalar aplicación" });
	await expect(aviso).toContainText("Instala la app para abrir tu panel más rápido.");
	await contexto.close();
});
