import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Secciones de la landing con datos de ejemplo en el catálogo (PLAN 4.4 en adelante). Solo en next dev.
const MODO_DEV = process.env.E2E_MODO === "dev";
const CLAVE = "elquijote:preferencias";

async function abrir(page: Page, preferencias: Record<string, string> = {}) {
	await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [CLAVE, JSON.stringify({ v: 1, ...preferencias })]);
	await page.goto("/catalogo#landing", { waitUntil: "load" });
	await expect(page.locator("[data-catalogo-dev]")).toBeVisible();
	await page.waitForTimeout(400);
}
const prueba = (page: Page, id: string) => page.locator(`[data-prueba="${id}"]`);

test.describe("secciones de la landing en el catálogo", () => {
	test.skip(!MODO_DEV, "el catálogo solo existe en next dev");
	test.describe.configure({ timeout: 180_000 });

	test("Nosotros: galería con el nombre de cada plato, fotos de la casa y respaldo sin foto", async ({ page }) => {
		await abrir(page);
		const galeria = prueba(page, "galeria-nosotros");
		await expect(galeria.getByRole("listitem")).toHaveCount(3);
		// El nombre es el enlace a la ficha (la leyenda también lleva «Lámina I…», solo decorativa).
		await expect(galeria.getByRole("link")).toHaveText(["Parrillada de la casa", "Enchiladas de la casa", "Plato sin foto"]);
		const fotos = galeria.locator("img");
		await expect(fotos).toHaveCount(2);
		for (const src of await fotos.evaluateAll((e) => e.map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src)))
			expect(src).toMatch(/^https:\/\/res\.cloudinary\.com\/dcb1tspbj\//);
		await expect(galeria.locator("[data-respaldo-imagen]")).toHaveCount(1);
		// Cada lámina lleva a la ficha de su plato.
		const enlaces = prueba(page, "demo-nosotros").getByRole("link");
		await expect(enlaces).toHaveCount(3);
		for (const h of await enlaces.evaluateAll((e) => e.map((a) => a.getAttribute("href")))) expect(h).toMatch(/^\/menu\/producto\/\d+$/);
	});

	test("el molino de Nosotros gira sin parar y se queda quieto con movimiento reducido (D-35)", async ({ page }) => {
		await abrir(page);
		const nombre = () => prueba(page, "demo-nosotros").locator(".molino-animado__aspas").evaluate((e) => getComputedStyle(e).animationName);
		expect(await nombre()).toBe("molino-aspas");
		expect(await prueba(page, "demo-nosotros").locator(".molino-animado__aspas").evaluate((e) => getComputedStyle(e).animationIterationCount)).toBe("infinite");
		await page.emulateMedia({ reducedMotion: "reduce" });
		expect(await nombre()).toBe("none");
	});

	test("Menú: platos con foto o respaldo y contraetiqueta; cada tarjeta lleva a su ficha", async ({ page }) => {
		await abrir(page);
		const demo = prueba(page, "demo-menu");
		const platos = demo.locator('[data-prueba="platos-menu"] > li');
		await expect(platos).toHaveCount(3);
		await expect(platos.first().getByRole("heading", { level: 3 })).toHaveText("Parrillada de la casa");
		await expect(platos.first().locator("dd").last()).toHaveText("$ 420");
		await expect(platos.nth(2).locator("[data-respaldo-imagen]")).toHaveCount(1);
		// Cada tarjeta enlaza a la ficha del plato (pedir a domicilio o en mesa), con el nombre del plato.
		await expect(platos.locator("a")).toHaveCount(3);
		for (const a of await platos.locator("a").all()) expect(await a.getAttribute("href")).toMatch(/^\/menu\/producto\/\d+$/);
		await expect(platos.first().getByRole("link")).toHaveAccessibleName("Parrillada de la casa");
		await expect(demo.getByRole("link")).toHaveCount(4);
		await expect(demo.getByRole("link", { name: "Ver la carta completa" })).toHaveAttribute("href", "/menu");
		await expect(prueba(page, "demo-menu-vacio")).toContainText("Todavía no hay platos publicados en la carta.");
	});

	test("Menú: con más platos de los que caben, flechas para recorrerlos; si caben, sin flechas", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await abrir(page);
		// 3 platos caben en escritorio: sin flechas.
		await expect(prueba(page, "demo-menu").getByRole("button", { name: /Siguientes de/ })).toHaveCount(0);
		const demo = prueba(page, "demo-menu-carrusel");
		await demo.scrollIntoViewIfNeeded();
		const siguiente = demo.getByRole("button", { name: "Siguientes de Platos de la casa" });
		const anterior = demo.getByRole("button", { name: "Anteriores de Platos de la casa" });
		await expect(siguiente).toBeVisible();
		await expect(anterior).toHaveAttribute("aria-disabled", "true");
		const ultimo = demo.locator('[data-prueba="platos-menu"] > li').last();
		await expect(ultimo).not.toBeInViewport({ ratio: 0.5 });
		await siguiente.click();
		await expect(ultimo).toBeInViewport({ ratio: 0.5 });
		await expect(siguiente).toHaveAttribute("aria-disabled", "true");
		await expect(anterior).not.toHaveAttribute("aria-disabled", "true");
		// La página no se desborda a lo ancho por el carrusel.
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
	});

	test("Menú: en pantallas chicas las flechas funcionan con un clic real y siempre tienen fondo opaco", async ({ page }) => {
		// Regresión: al pulsar, el botón aplicaba translate-y-px y la flecha (centrada con translate) saltaba bajo el cursor: el clic se perdía.
		for (const ancho of [768, 390]) {
			await page.setViewportSize({ width: ancho, height: 900 });
			await abrir(page);
			const demo = prueba(page, "demo-menu-carrusel");
			await demo.scrollIntoViewIfNeeded();
			const lista = demo.locator('[data-prueba="platos-menu"]');
			const siguiente = demo.getByRole("button", { name: "Siguientes de Platos de la casa" });
			const anterior = demo.getByRole("button", { name: "Anteriores de Platos de la casa" });
			await expect(siguiente).toBeVisible();
			for (const flecha of [siguiente, anterior]) {
				await expect(flecha).toHaveCSS("opacity", "1");
				expect(await flecha.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toMatch(/rgba\(.*,\s*0(\.\d+)?\)$|transparent/);
			}
			const caja = (await siguiente.boundingBox())!;
			await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
			await expect.poll(() => lista.evaluate((e) => e.scrollLeft)).toBeGreaterThan(50);
			await expect(anterior).not.toHaveAttribute("aria-disabled", "true");
			expect(page.url()).not.toContain("/menu/producto");
		}
	});

	test("Promociones: vigentes con insignia, precio y vigencia; sin emoji; enlace a /promociones", async ({ page }) => {
		await abrir(page);
		const demo = prueba(page, "demo-promociones");
		const tarjetas = demo.locator('[data-prueba="promociones-landing"] > li');
		await expect(tarjetas).toHaveCount(2);
		const primera = tarjetas.first();
		await expect(primera.getByRole("heading", { level: 3 })).toHaveText("Menú de mediodía");
		await expect(primera.locator("dd")).toHaveText(["$ 480", "$ 390", "30 de noviembre"]);
		await expect(primera.locator("s")).toHaveCount(1);
		await expect(demo.getByRole("link", { name: "Ver todas las promociones" })).toHaveCount(0);
		expect(await demo.textContent()).not.toMatch(/\p{Extended_Pictographic}/u);
		await expect(prueba(page, "demo-promociones-vacias")).toContainText("Ahora mismo no hay promociones vigentes.");
		await expect(prueba(page, "demo-promociones-vacias").getByRole("link")).toHaveCount(0);
	});

	for (const tema of ["oscuro", "claro"] as const) {
		for (const ancho of [360, 1440]) {
			test(`axe y sin desbordar a ${ancho} px, tema ${tema}`, async ({ page }, info) => {
				await page.setViewportSize({ width: ancho, height: 900 });
				await abrir(page, { tema, ...(ancho === 360 ? { tamanoTexto: "muy-grande" } : {}) });
				const r = await new AxeBuilder({ page }).include("section#landing").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
				expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
				expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
				await page.locator("section#landing").screenshot({ path: `test-results/catalogo/${info.project.name}/landing-${tema}-${ancho}.png`, animations: "disabled" });
			});
		}
	}
});
