import { test, expect, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { archivoSesion } from "./roles";
import { comprobarCalculos } from "./calculos";

// Panel de sala (PLAN 5.18; PLAN-AMPLIACION D-24). Contra el build de producción, con sesión de
// mesero y el API simulado: `/mesas`, la carta, `/pedidos/admin/recent`, el alta con su confirmación
// y «servido».
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

const CLAVE = "elquijote:preferencias";
const MESAS = [
	{ id: 1, numero: "1", nombre: null, capacidad: 4, activa: true },
	{ id: 2, numero: "2", nombre: null, capacidad: 2, activa: true },
	{ id: 3, numero: "3", nombre: "Terraza", capacidad: 6, activa: false },
];
const CARTA = [
	{ id: 10, nombre: "Platos fuertes", platillos: [{ id: 101, nombre: "Enchiladas suizas", precio: "150.00" }, { id: 102, nombre: "Molcajete", precio: "320.00" }] },
];
const PEDIDO_LISTO = { id: "b0b0b0b0-0000-4000-8000-000000000002", table: "Mesa 2", status: "lista", total: 150 };

type PedidoSimulado = { id: string; table: string; status: string; total: number; openedAt?: string; items?: { nombre: string; cantidad: number; notas: string | null }[] };
async function abrir(browser: Browser, ancho = 390, preferencias: Record<string, string> = {}, inicial: PedidoSimulado[] = [PEDIDO_LISTO]) {
	const contexto = await browser.newContext({ storageState: archivoSesion("mesero"), viewport: { width: ancho, height: 900 } });
	const page = await contexto.newPage();
	await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [CLAVE, JSON.stringify({ v: 1, ...preferencias })]);
	const peticiones: { metodo: string; ruta: string; cuerpo: unknown }[] = [];
	let pedidos: PedidoSimulado[] = inicial;
	const consultas: string[] = [];
	await page.route(
		(url) => url.origin === "http://localhost:3100" && !url.pathname.startsWith("/_next"),
		async (r) => {
			const p = r.request();
			if (!["fetch", "xhr"].includes(p.resourceType()) || p.headers()["rsc"]) return r.fallback();
			const camino = new URL(p.url()).pathname;
			const json = (cuerpo: unknown) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cuerpo) });
			if (p.method() !== "GET") peticiones.push({ metodo: p.method(), ruta: camino, cuerpo: p.postDataJSON() });
			if (camino.endsWith("/mesas")) return json(MESAS);
			if (camino.endsWith("/menu/categories/with-products")) return json(CARTA);
			if (camino.endsWith("/pedidos/admin/recent")) {
				consultas.push(new URL(p.url()).search);
				return json(pedidos);
			}
			if (camino.endsWith("/confirmar-mesero")) {
				pedidos = pedidos.map((x) => (camino.includes(x.id) ? { ...x, status: "abierta" } : x));
				return json({ success: true });
			}
			if (camino.endsWith("/pedidos/mesa")) return json({ success: true, ordenId: "nuevo-1", total: "300.00" });
			if (camino.includes("/pedidos/confirmar/")) {
				pedidos = [...pedidos, { id: "nuevo-1", table: "Mesa 1", status: "abierta", total: 300, openedAt: new Date(Date.now() + 30_000).toISOString() }]; // reloj del servidor 30 s adelantado
				return json({ success: true, ordenId: "nuevo-1" });
			}
			if (camino.endsWith("/reservations")) {
				const en = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
				return json([
					{ id: "r2", clienteNombre: "Luis Gil", fechaHora: en(90), numComensales: 2, estatus: "pendiente", mesaNumero: null },
					{ id: "r1", clienteNombre: "Ana Ruiz", fechaHora: en(30), numComensales: 4, estatus: "confirmada", mesaNumero: "A02" },
					{ id: "r3", clienteNombre: "Eva Mora", fechaHora: en(45), numComensales: 3, estatus: "cancelada", mesaNumero: "B01" },
				]);
			}
			if (camino.includes("/pedidos/cancelar/")) {
				pedidos = pedidos.filter((x) => !camino.includes(x.id));
				return json({ success: true });
			}
			if (camino.endsWith("/estatus")) {
				pedidos = pedidos.map((x) => (camino.includes(x.id) ? { ...x, status: "entregada" } : x));
				return json({ success: true });
			}
			await json([]);
		},
	);
	await page.goto("/dashboard/mesero", { waitUntil: "load" });
	return { contexto, page, peticiones, consultas };
}

test("pedido del cliente «por confirmar»: el mesero lo repasa en la mesa y lo confirma; entonces va a cocina", async ({ browser }) => {
	const porConfirmar = { id: "c0c0c0c0-0000-4000-8000-000000000003", table: "Mesa 1", status: "por_confirmar", total: 300, items: [{ nombre: "ENCHILADAS SUIZAS", cantidad: 2, notas: "SIN CEBOLLA" }] };
	const { contexto, page, peticiones, consultas } = await abrir(browser, 390, {}, [porConfirmar]);
	const main = page.locator("main");
	// La sala pide también los que esperan al mesero (cocina y la app móvil no los reciben).
	await expect.poll(() => consultas[0]).toBe("?incluirPorConfirmar=1");
	const mesa1 = main.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Mesa 1" }) });
	await expect(mesa1).toContainText("Por confirmar");
	await expect(mesa1.locator('[data-prueba="pedido-por-confirmar"]')).toContainText("2 × Enchiladas suizas (Sin cebolla)");
	await mesa1.getByRole("button", { name: "Confirmar el pedido de Mesa 1" }).click();
	await expect.poll(() => peticiones.map((x) => `${x.metodo} ${x.ruta}`)).toContain(`POST /pedidos/${porConfirmar.id}/confirmar-mesero`);
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Mesa 1: pedido confirmado");
	await expect(mesa1.getByRole("button", { name: "Confirmar el pedido de Mesa 1" })).toHaveCount(0);
	await contexto.close();
});

test("cancelar un pedido recién enviado con motivo, dentro de los 2 minutos (paridad con la móvil)", async ({ browser }) => {
	const { contexto, page, peticiones } = await abrir(browser);
	const main = page.locator("main");
	await expect(main.getByRole("button", { name: "Cancelar el pedido de Mesa 1" })).toHaveCount(0);
	await main.getByRole("button", { name: "Tomar pedido de Mesa 1" }).click();
	const panel = page.getByRole("dialog", { name: "Pedido de Mesa 1" });
	await panel.getByRole("button", { name: "Añadir un Enchiladas suizas" }).click();
	await panel.getByRole("button", { name: /^Enviar a cocina/ }).click();
	await expect(panel).toBeHidden();
	await main.getByRole("button", { name: "Cancelar el pedido de Mesa 1" }).click();
	const dialogo = page.getByRole("dialog", { name: "¿Cancelar el pedido de Mesa 1?" });
	await dialogo.getByLabel("Motivo de la cancelación").fill("El cliente se equivocó de platillo");
	await dialogo.getByRole("button", { name: "Sí, cancelar" }).click();
	await expect(dialogo).toBeHidden();
	expect(peticiones.at(-1)).toEqual({ metodo: "PATCH", ruta: "/pedidos/cancelar/nuevo-1", cuerpo: { motivo: "El cliente se equivocó de platillo" } });
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Pedido de Mesa 1 cancelado");
	await expect(main.getByRole("button", { name: "Cancelar el pedido de Mesa 1" })).toHaveCount(0);
	await contexto.close();
});

test("reservaciones de hoy para sala: por hora y sin canceladas (paridad con la móvil)", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const filas = page.locator("main").getByRole("list", { name: "Reservaciones de hoy" }).getByRole("listitem");
	await expect(filas).toHaveCount(2);
	await expect(filas.nth(0)).toContainText("Ana Ruiz");
	await expect(filas.nth(0)).toContainText("4 personas · Mesa A02");
	await expect(filas.nth(0)).toContainText("Confirmada");
	await expect(filas.nth(1)).toContainText("Luis Gil");
	await expect(filas.nth(1)).toContainText("sin mesa");
	await contexto.close();
});

test("notas por platillo y nota general para cocina, como en la móvil", async ({ browser }) => {
	const { contexto, page, peticiones } = await abrir(browser);
	const main = page.locator("main");
	await main.getByRole("button", { name: "Tomar pedido de Mesa 1" }).click();
	const panel = page.getByRole("dialog", { name: "Pedido de Mesa 1" });
	await panel.getByRole("button", { name: "Añadir un Enchiladas suizas" }).click();
	await panel.getByLabel("Nota de Enchiladas suizas").fill("  Sin crema ");
	await panel.getByLabel("Nota general para cocina").fill("Alérgico a la nuez");
	await panel.getByLabel("Comensales").fill("2");
	await panel.getByRole("button", { name: /^Enviar a cocina/ }).click();
	await expect(panel).toBeHidden();
	expect(peticiones[0]).toEqual({
		metodo: "POST",
		ruta: "/pedidos/mesa",
		cuerpo: { mesa: "1", items: [{ platilloId: 101, cantidad: 1, notas: "Sin crema" }], numComensales: 2, notasCocina: "Alérgico a la nuez" },
	});
	await contexto.close();
});

test("tomar un pedido: el mismo alta y confirmación de la móvil, y la mesa pasa a ocupada", async ({ browser }) => {
	const { contexto, page, peticiones } = await abrir(browser);
	const main = page.locator("main");
	await expect(main.getByText("Datos de ejemplo")).toHaveCount(0);
	// La mesa inactiva no aparece.
	await expect(main.getByRole("list", { name: "Mesas" }).getByRole("listitem")).toHaveCount(2);
	await main.getByRole("button", { name: "Tomar pedido de Mesa 1" }).click();
	const panel = page.getByRole("dialog", { name: "Pedido de Mesa 1" });
	await panel.getByRole("button", { name: "Añadir un Enchiladas suizas" }).click();
	await panel.getByRole("button", { name: "Añadir un Enchiladas suizas" }).click();
	await panel.getByLabel("Comensales").fill("3");
	await panel.getByRole("button", { name: /^Enviar a cocina/ }).click();
	await expect(panel).toBeHidden();
	expect(peticiones).toEqual([
		{ metodo: "POST", ruta: "/pedidos/mesa", cuerpo: { mesa: "1", items: [{ platilloId: 101, cantidad: 2 }], numComensales: 3 } },
		{ metodo: "POST", ruta: "/pedidos/confirmar/nuevo-1", cuerpo: {} },
	]);
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Pedido de Mesa 1 enviado a cocina");
	await contexto.close();
});

test("lo agotado no se puede añadir, y si se agota mientras tanto se dice qué pasó (no «revisa la conexión»)", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const conAgotado = [{ ...CARTA[0], platillos: [...CARTA[0].platillos, { id: 103, nombre: "Cajita kids", precio: "200.00", disponible: false }] }];
	await page.route("**/menu/categories/with-products", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(conAgotado) }));
	await page.route("**/pedidos/mesa", (r) =>
		r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ statusCode: 400, message: "Molcajete se agotó por ahora." }) }),
	);
	await page.reload({ waitUntil: "load" });
	await page.locator("main").getByRole("button", { name: "Tomar pedido de Mesa 1" }).click();
	const panel = page.getByRole("dialog", { name: "Pedido de Mesa 1" });
	await expect(panel.getByRole("listitem").filter({ hasText: "Cajita kids" })).toContainText("Agotado");
	await expect(panel.getByRole("button", { name: "Añadir un Cajita kids" })).toBeDisabled();
	await panel.getByRole("button", { name: "Añadir un Molcajete" }).click();
	await panel.getByRole("button", { name: /^Enviar a cocina/ }).click();
	await expect(panel).toContainText("Molcajete se agotó por ahora.");
	await expect(panel).not.toContainText("Revisa la conexión");
	await contexto.close();
});

test("si el API ya no reconoce la sesión (401), se limpia y vuelve a /login con regreso a la sala", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	await page.route("**/mesas", (r) => r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ statusCode: 401, message: "Token no encontrado o expirado" }) }));
	await page.reload();
	await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard%2Fmesero$/);
	expect(await page.evaluate(() => localStorage.getItem("authToken"))).toBeNull();
	await contexto.close();
});

test("token de acceso vencido: se renueva con el de renovación y la sala sigue sin pedir la contraseña", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const sesion = (await contexto.cookies()).find((c) => c.name === "session")?.value ?? "";
	await page.evaluate(() => localStorage.setItem("refreshToken", "renovacion-1"));
	const renovaciones: unknown[] = [];
	await page.route("**/auth/refresh", async (r) => {
		renovaciones.push(r.request().postDataJSON());
		await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: sesion, refreshToken: "renovacion-2" }) });
	});
	let vencido = true;
	await page.route("**/mesas", async (r) => {
		if (vencido) {
			vencido = false;
			return r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ statusCode: 401, message: "Token no encontrado o expirado" }) });
		}
		await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MESAS) });
	});
	await page.reload();
	await expect(page.locator("main").getByRole("button", { name: "Tomar pedido de Mesa 1" })).toBeVisible();
	await expect(page).toHaveURL(/\/dashboard\/mesero$/);
	expect(renovaciones).toEqual([{ refreshToken: "renovacion-1" }]);
	expect(await page.evaluate(() => localStorage.getItem("refreshToken"))).toBe("renovacion-2");
	await contexto.close();
});

test("al volver a /login con la sesión vencida, se renueva sola y regresa a la pantalla", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const sesion = (await contexto.cookies()).find((c) => c.name === "session")?.value ?? "";
	await page.evaluate(() => localStorage.setItem("refreshToken", "renovacion-1"));
	await page.route("**/auth/refresh", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: sesion, refreshToken: "renovacion-2" }) }));
	await page.goto("/login?callbackUrl=%2Fdashboard%2Fmesero");
	await expect(page).toHaveURL(/\/dashboard\/mesero$/);
	await contexto.close();
});

test("un plato listo se marca servido con el PATCH de estatus", async ({ browser }) => {
	const { contexto, page, peticiones } = await abrir(browser);
	const boton = page.locator("main").getByRole("button", { name: "Entregar en la mesa el pedido de Mesa 2" });
	expect((await boton.boundingBox())!.height).toBeGreaterThanOrEqual(48);
	await boton.click();
	await expect(boton).toBeHidden();
	expect(peticiones).toEqual([{ metodo: "PATCH", ruta: `/pedidos/${PEDIDO_LISTO.id}/estatus`, cuerpo: { estatus: "entregada" } }]);
	await contexto.close();
});

for (const tema of ["oscuro", "claro"] as const) {
	for (const [ancho, tamanoTexto] of [
		[360, "muy-grande"],
		[390, "normal"],
		[768, "normal"],
		[1440, "normal"],
	] as const) {
		test(`axe, sin desbordar y captura: ${ancho} px, tema ${tema}`, async ({ browser }, info) => {
			const { contexto, page } = await abrir(browser, ancho, { tema, tamanoTexto });
			await expect(page.locator("main").getByRole("list", { name: "Mesas" })).toBeVisible();
			const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
			expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
			await page.screenshot({ path: `test-results/mesero/${info.project.name}/mesero-${tema}-${ancho}.png`, fullPage: true, animations: "disabled" });
			await contexto.close();
		});
	}
}

test("«Ver cálculo»: cada cifra de las tarjetas se rehace desde su desglose (P1.4)", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, 1280);
	await expect(page.locator("main").getByRole("button", { name: /^Ver cálculo de / }).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
	expect(await comprobarCalculos(page)).toHaveLength(3);
	await contexto.close();
});
