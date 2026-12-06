import { test, expect, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { archivoSesion, type Rol } from "./roles";

// Layout de los paneles (PLAN 5.1). Contra el build de producción, con sesión simulada.
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

const CLAVE = "elquijote:preferencias";

async function abrir(browser: Browser, rol: Rol, ruta: string, ancho: number, preferencias: Record<string, string> = {}) {
	const contexto = await browser.newContext({ storageState: archivoSesion(rol), viewport: { width: ancho, height: 900 } });
	const page = await contexto.newPage();
	await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [CLAVE, JSON.stringify({ v: 1, ...preferencias })]);
	await page.goto(ruta, { waitUntil: "load" });
	return { contexto, page };
}

const NAV_ADMIN = "Navegación del panel de administración";

test("admin en 1440 px: barra lateral con la entrada activa, un solo main y el salto al contenido", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin/inventory/suppliers", 1440);
	const lateral = page.locator('[data-prueba="barra-lateral-panel"]');
	await expect(lateral).toBeVisible();
	const nav = page.getByRole("navigation", { name: NAV_ADMIN });
	await expect(nav.getByRole("link", { name: "Proveedores" })).toHaveAttribute("aria-current", "page");
	await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
	// D-27/D-30: diez entradas con Mesas (P1.3) y Sitio web, todas a la vista (D-29: nada plegado ni oculto).
	await expect(nav.getByRole("link")).toHaveCount(10);
	await expect(nav.getByRole("button")).toHaveCount(0);
	for (const nombre of ["Inicio", "Reservas", "Mesas", "Carta", "Promociones", "Existencias", "Proveedores", "Personal y nómina", "Facturas", "Sitio web"])
		await expect(nav.getByRole("link", { name: nombre, exact: true })).toBeVisible();
	await expect(page.locator("main")).toHaveCount(1);
	await expect(page.getByRole("button", { name: "Abrir la navegación" })).toHaveCount(0);
	// La barra lateral no tapa el contenido: empieza donde acaba ella.
	const [l, m] = await Promise.all([lateral.boundingBox(), page.locator("main").boundingBox()]);
	expect(Math.round(m!.x)).toBeGreaterThanOrEqual(Math.round(l!.x + l!.width));

	await page.locator(".saltar-contenido").focus();
	await page.keyboard.press("Enter");
	await expect(page.locator("main")).toBeFocused();
	await contexto.close();
});

test("admin en 360 px: el contenido ocupa todo el ancho y la navegación entera se abre en un panel lateral", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin", 360);
	await expect(page.locator('[data-prueba="barra-lateral-panel"]')).toBeHidden();
	const main = await page.locator("main").boundingBox();
	expect(Math.round(main!.x)).toBe(0);
	expect(Math.round(main!.width)).toBe(360);

	// Cerrado: la navegación no está a la vista ni en el árbol de accesibilidad; solo el botón de la barra superior.
	const abrirMenu = page.getByRole("button", { name: "Abrir la navegación" });
	await expect(abrirMenu).toBeVisible();
	await expect(page.getByRole("navigation", { name: NAV_ADMIN })).toHaveCount(0);

	await abrirMenu.click();
	const panel = page.getByRole("dialog", { name: "Menú" });
	await expect(panel).toBeVisible();
	await expect(panel).toContainText("Administración");
	const nav = panel.getByRole("navigation", { name: NAV_ADMIN });
	await expect(nav.getByRole("link")).toHaveCount(10);
	await expect(nav.getByRole("button")).toHaveCount(0);
	for (const enlace of await nav.getByRole("link").all()) await expect(enlace).toBeInViewport();
	await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
	// Entra desde la izquierda y cabe en la pantalla, sin desbordarla.
	const caja = await panel.boundingBox();
	expect(Math.round(caja!.x)).toBe(0);
	expect(caja!.width).toBeLessThanOrEqual(360);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

	// Elegir una entrada navega y cierra el panel.
	await nav.getByRole("link", { name: "Reservas" }).click();
	await expect(page).toHaveURL(/\/dashboard\/admin\/reservations$/);
	await expect(page.getByRole("dialog", { name: "Menú" })).toHaveCount(0);
	await expect(page.locator("main")).toBeVisible();

	// Reabierto: la activa es la nueva; Esc lo cierra y el foco vuelve al botón.
	await abrirMenu.click();
	await expect(page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Reservas" })).toHaveAttribute("aria-current", "page");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog", { name: "Menú" })).toHaveCount(0);
	await expect(abrirMenu).toBeFocused();
	await contexto.close();
});

test("el menú del panel va de 1023 px hacia abajo; a 1024 px o más, barra lateral y sin botón", async ({ browser }) => {
	// 1023 px: botón y nada de barra lateral.
	const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin/mesas", 1023);
	await expect(page.locator('[data-prueba="barra-lateral-panel"]')).toBeHidden();
	await expect(page.getByRole("button", { name: "Abrir la navegación" })).toBeVisible();
	await page.getByRole("button", { name: "Abrir la navegación" }).click();
	await expect(page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Mesas" })).toHaveAttribute("aria-current", "page");

	// Al crecer la ventana con el panel abierto, se cierra solo: ya hay barra lateral.
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(page.getByRole("dialog", { name: "Menú" })).toHaveCount(0);
	await expect(page.locator('[data-prueba="barra-lateral-panel"]')).toBeVisible();
	await expect(page.getByRole("button", { name: "Abrir la navegación" })).toHaveCount(0);
	await expect(page.getByRole("navigation", { name: NAV_ADMIN }).getByRole("link", { name: "Mesas" })).toHaveAttribute("aria-current", "page");
	await contexto.close();
});

test("admin en 768 px (tableta): el menú abre el panel con todas las entradas y la barra superior cabe", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin/inventory", 768);
	await page.getByRole("button", { name: "Abrir la navegación" }).click();
	const nav = page.getByRole("dialog", { name: "Menú" }).getByRole("navigation", { name: NAV_ADMIN });
	await expect(nav.getByRole("link")).toHaveCount(10);
	await expect(nav.getByRole("link", { name: "Existencias" })).toHaveAttribute("aria-current", "page");
	await contexto.close();
});

test("admin en 1440 px: la barra lateral se contrae a solo iconos y su botón sigue ahí para expandirla", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin/inventory/suppliers", 1440);
	const lateral = page.locator('[data-prueba="barra-lateral-panel"]');
	await expect(lateral).toHaveAttribute("data-contraida", "false");
	expect(Math.round((await lateral.boundingBox())!.width)).toBe(256);

	await lateral.getByRole("button", { name: "Contraer barra lateral" }).click();
	await expect(lateral).toHaveAttribute("data-contraida", "true");
	// Sin animación: el ancho nuevo es inmediato.
	expect(Math.round((await lateral.boundingBox())!.width)).toBe(72);
	const nav = page.getByRole("navigation", { name: NAV_ADMIN });
	await expect(nav.getByRole("link")).toHaveCount(10);
	await expect(nav.getByRole("link", { name: "Inventario: proveedores" })).toHaveAttribute("aria-current", "page");
	for (const enlace of await nav.getByRole("link").all()) {
		const c = await enlace.boundingBox();
		expect(c!.width).toBeGreaterThanOrEqual(44);
		expect(c!.height).toBeGreaterThanOrEqual(44);
	}
	// El contenido no queda debajo de la barra.
	const [l, m] = await Promise.all([lateral.boundingBox(), page.locator("main").boundingBox()]);
	expect(Math.round(m!.x)).toBeGreaterThanOrEqual(Math.round(l!.x + l!.width));

	await lateral.getByRole("button", { name: "Expandir barra lateral" }).click();
	await expect(lateral).toHaveAttribute("data-contraida", "false");
	expect(Math.round((await lateral.boundingBox())!.width)).toBe(256);
	await contexto.close();
});

for (const rol of ["mesero", "cajero", "cocina"] as const) {
	test(`${rol}: no ve ninguna entrada de administración y cierra sesión desde la cuenta`, async ({ browser }) => {
		const { contexto, page } = await abrir(browser, rol, `/dashboard/${rol}`, 360);
		await expect(page.getByRole("navigation", { name: NAV_ADMIN })).toHaveCount(0);
		await expect(page.locator('a[href^="/dashboard/admin"]')).toHaveCount(0);
		await expect(page.getByRole("button", { name: "Abrir la navegación" })).toHaveCount(0);
		await expect(page.locator("main")).toHaveCount(1);
		await page.locator('[data-prueba="abrir-cuenta-panel"]').click();
		await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
		await contexto.close();
	});
}

for (const tema of ["oscuro", "claro"] as const) {
	for (const [ancho, tamanoTexto] of [
		[360, "muy-grande"],
		[1440, "normal"],
	] as const) {
		test(`marco del panel con axe y captura: ${ancho} px, tema ${tema}`, async ({ browser }, info) => {
			const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin", ancho, { tema, tamanoTexto });
			// El contenido de cada pantalla se rehace en 5.2–5.19: aquí solo se mide el marco.
			const r = await new AxeBuilder({ page })
				.include('[data-prueba="barra-superior-panel"]')
				.include(ancho >= 1024 ? '[data-prueba="barra-lateral-panel"]' : "a.saltar-contenido")
				.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
				.analyze();
			expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
			const barra = await page.locator('[data-prueba="barra-superior-panel"]').boundingBox();
			expect(Math.round(barra!.x + barra!.width)).toBeLessThanOrEqual(ancho);
			await page.screenshot({ path: `test-results/layout-paneles/${info.project.name}/panel-${tema}-${ancho}.png`, animations: "disabled" });
			await contexto.close();
		});
	}
}

for (const tema of ["oscuro", "claro"] as const) {
	test(`panel del menú abierto a 360 px con texto al 125 %, tema ${tema}: axe sin violaciones y sin desborde`, async ({ browser }, info) => {
		const { contexto, page } = await abrir(browser, "admin", "/dashboard/admin/inventory/suppliers", 360, { tema, tamanoTexto: "muy-grande" });
		await page.getByRole("button", { name: "Abrir la navegación" }).click();
		const panel = page.getByRole("dialog", { name: "Menú" });
		await expect(panel).toBeVisible();
		const r = await new AxeBuilder({ page })
			.include('[role="dialog"]')
			.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
			.analyze();
		expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
		// Con texto grande el cuerpo del panel puede no caber: entonces se desplaza y llega a la última entrada.
		await panel.getByRole("link", { name: "Sitio web" }).scrollIntoViewIfNeeded();
		await expect(panel.getByRole("link", { name: "Sitio web" })).toBeInViewport();
		await page.screenshot({ path: `test-results/layout-paneles/${info.project.name}/menu-abierto-${tema}-360.png`, animations: "disabled" });
		await contexto.close();
	});
}

// DT-09: el panel llega en streaming tras app/loading.tsx; si un contexto de la raíz cambia de valor
// antes de que llegue su HTML, React lo pinta en el cliente y la copia del servidor queda oculta en
// el DOM: dos <main id="contenido-panel">. Las preferencias guardadas (tema oscuro) y la sesión de
// /api/auth/me son los cambios que lo disparaban. Es una carrera: se repite la carga para atraparla.
test("al cargar el panel nunca hay dos marcos (un solo main#contenido-panel)", async ({ browser }) => {
	for (let vez = 0; vez < 10; vez++) {
		const contexto = await browser.newContext({ storageState: archivoSesion("admin"), viewport: { width: 1440, height: 900 } });
		const page = await contexto.newPage();
		await page.addInitScript((clave) => {
			localStorage.setItem(clave, JSON.stringify({ v: 1, tema: "oscuro" }));
			const w = window as unknown as { __maxMains: number };
			w.__maxMains = 0;
			new MutationObserver(() => {
				w.__maxMains = Math.max(w.__maxMains, document.querySelectorAll("main#contenido-panel").length);
			}).observe(document, { subtree: true, childList: true });
		}, CLAVE);
		// La ruta antigua redirige a la nueva: el caso donde más se veía.
		await page.goto("/dashboard/admin/finance", { waitUntil: "load" });
		await expect(page).toHaveURL(/\/dashboard\/admin\?panel=caja$/);
		await expect(page.locator("main#contenido-panel")).toHaveCount(1);
		await page.waitForTimeout(500);
		expect(await page.evaluate(() => (window as unknown as { __maxMains: number }).__maxMains), `carga ${vez + 1}`).toBe(1);
		await contexto.close();
	}
});
