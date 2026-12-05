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

test("aviso compacto, se oculta solo y «Instalar el sitio como app» sigue en el menú lateral", async ({ page }) => {
	await page.clock.install();
	await simularApi(page);
	await page.goto("/", { waitUntil: "load" });
	await page.waitForTimeout(500);
	await ofrecerInstalacion(page);

	const aviso = page.getByRole("dialog", { name: "Instalar aplicación" });
	await expect(aviso).toBeVisible();
	await expect(aviso).toContainText("Instala el sitio como app.");
	await expect(aviso).toContainText("Sin conexión solo cargarán algunos apartados.");
	// Compacto: a 390 px, dos renglones (el aviso y lo que pasa sin conexión); antes se partía en 5.
	expect((await aviso.boundingBox())!.height).toBeLessThan(90);

	await page.clock.fastForward(9_000);
	await expect(aviso).toBeHidden();

	await page.getByRole("button", { name: "Abrir el menú" }).click();
	const opcion = page.getByRole("button", { name: /^Instalar el sitio como app/ });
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

test("en los paneles del personal, el mismo aviso: instalar el sitio como app y qué pasa sin conexión", async ({ browser }) => {
	const contexto = await browser.newContext({ storageState: archivoSesion("admin"), viewport: { width: 390, height: 844 } });
	const page = await contexto.newPage();
	await simularApi(page);
	await page.goto("/dashboard/admin", { waitUntil: "load" });
	await page.waitForTimeout(500);
	await ofrecerInstalacion(page);
	const aviso = page.getByRole("dialog", { name: "Instalar aplicación" });
	await expect(aviso).toContainText("Instala el sitio como app.");
	await expect(aviso).toContainText("Sin conexión solo cargarán algunos apartados.");
	await expect(aviso).not.toContainText("pedir");
	await contexto.close();
});
