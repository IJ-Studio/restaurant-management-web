import { test, expect, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { archivoSesion } from "./roles";
import { comprobarCalculos } from "./calculos";

// Panel de caja (PLAN 5.17; PLAN-AMPLIACION D-24). Contra el build de producción, con sesión de
// cajero y el API simulado: `/caja/actual`, `/pedidos/admin/recent`, `/pedidos/metodos-pago` y el cobro.
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

const CLAVE = "elquijote:preferencias";
const CUENTAS = [
	{ id: "a1b2c3d4-0000-4000-8000-000000000001", customer: "Ana Ruiz", table: "Mesa 4", time: "20:15", status: "entregada", total: 48.5, items: [{ nombre: "Enchiladas", cantidad: 1 }] },
	{ id: "a1b2c3d4-0000-4000-8000-000000000002", customer: "Luis Gil", table: "Mesa 7", time: "20:30", status: "entregada", total: 320, items: [{ nombre: "Molcajete", cantidad: 1 }] },
	{ id: "a1b2c3d4-0000-4000-8000-000000000003", customer: "Sin cliente", table: "Mesa 2", time: "20:40", status: "en_preparacion", total: 150, items: [] },
];
const METODOS = [
	{ id: 1, nombre: "Efectivo", tipo: "efectivo", aplicaPropina: true, esEfectivo: true },
	{ id: 2, nombre: "Tarjeta", tipo: "terminal", aplicaPropina: true, esEfectivo: false },
];
const CAJA = {
	abierta: true,
	fechaApertura: "2026-11-03T14:00:00.000Z",
	fondoInicial: 500,
	totalVentas: 1200,
	propinas: 90,
	numPagos: 6,
	efectivoEsperado: 1350,
	// Desglose del API (P1.4), coherente con las cifras de arriba.
	calculos: {
		totalVentas: { formula: "efectivo + tarjeta + digital", operacion: "suma", datos: [{ clave: "efectivo", valor: 800 }, { clave: "tarjeta", valor: 300 }, { clave: "digital", valor: 100 }] },
		propinas: { formula: "en efectivo + otros", operacion: "suma", datos: [{ clave: "en efectivo", valor: 50 }, { clave: "con otros métodos", valor: 40 }] },
		efectivoEsperado: { formula: "fondo + efectivo + propinas en efectivo", operacion: "suma", datos: [{ clave: "fondo inicial", valor: 500 }, { clave: "ventas en efectivo", valor: 800 }, { clave: "propinas en efectivo", valor: 50 }] },
	},
};

async function abrir(browser: Browser, ancho = 1024, preferencias: Record<string, string> = {}, caja: unknown = CAJA) {
	const contexto = await browser.newContext({ storageState: archivoSesion("cajero"), viewport: { width: ancho, height: 900 } });
	const page = await contexto.newPage();
	await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [CLAVE, JSON.stringify({ v: 1, ...preferencias })]);
	page.on("dialog", () => {
		throw new Error("La página abrió un alert() o confirm()");
	});
	const cobros: { ruta: string; cuerpo: unknown }[] = [];
	const solicitudes: unknown[] = [];
	let cuentas = [...CUENTAS];
	await page.route(
		(url) => url.origin === "http://localhost:3100" && !url.pathname.startsWith("/_next"),
		async (r) => {
			const p = r.request();
			if (!["fetch", "xhr"].includes(p.resourceType()) || p.headers()["rsc"]) return r.fallback();
			const camino = new URL(p.url()).pathname;
			const json = (cuerpo: unknown) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cuerpo) });
			if (camino.endsWith("/caja/actual")) return json(caja);
			if (camino.endsWith("/pedidos/admin/recent")) return json(cuentas);
			if (camino.endsWith("/pedidos/metodos-pago")) return json(METODOS);
			// Mesa 7 ya pagó $120 de $320: el detalle dice lo que falta.
			if (p.method() === "GET" && camino.endsWith("/pedidos/a1b2c3d4-0000-4000-8000-000000000002")) return json({
					total: "320.00",
					pagado: "120.00",
					restante: "200.00",
					items: [
						{ id: 1, cantidad: 2, precioUnitario: "80.00", platillo: { nombre: "Paella valenciana" } },
						{ id: 2, cantidad: 1, precioUnitario: "160.00", platillo: { nombre: "Vino tinto" } },
					],
				});
			if (camino.endsWith("/solicitudes-factura") && p.method() === "POST") {
				solicitudes.push(p.postDataJSON());
				return json({ id: 9, estatus: "pendiente" });
			}
			const cobro = camino.match(/\/pedidos\/([^/]+)\/cobrar$/);
			if (cobro && p.method() === "POST") {
				cobros.push({ ruta: camino, cuerpo: p.postDataJSON() });
				cuentas = cuentas.filter((c) => c.id !== cobro[1]);
				return json({ success: true, cambio: "1.50" });
			}
			await json([]);
		},
	);
	await page.goto("/dashboard/cajero", { waitUntil: "load" });
	return { contexto, page, cobros, solicitudes };
}

test("cobrar en efectivo: método del API, cambio en vivo, faltante avisado y el mismo POST de la móvil", async ({ browser }) => {
	const { contexto, page, cobros } = await abrir(browser);
	const main = page.locator("main");
	const porCobrar = main.getByRole("list", { name: "Cuentas por cobrar" }).getByRole("listitem");
	await expect(porCobrar).toHaveCount(2);
	await expect(main.getByText("Datos de ejemplo")).toHaveCount(0);
	// La caja de prueba se abrió otro día: se dice cuál, no solo la hora.
	await expect(main).toContainText(/Abierta desde el 3 nov/);
	// D-37: sin la ruta del QR en `config/app-operaciones.ts`, el bloque no aparece.
	await expect(main.locator('[data-prueba="qr-app-operaciones"]')).toHaveCount(0);
	const boton = main.getByRole("button", { name: /^Cobrar \$\s48\.50 de Mesa 4$/ });
	expect((await boton.boundingBox())!.height).toBeGreaterThanOrEqual(48);
	await boton.click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 4" });
	await dialogo.getByLabel("Recibido").fill("40");
	await expect(dialogo).toContainText("Faltan");
	await dialogo.getByRole("button", { name: /^Cobrar/ }).click();
	await expect(dialogo.getByText(/Faltan \$\s8\.50\./)).toBeVisible();
	// El aviso del efectivo no se queda si se cambia a tarjeta (y de vuelta).
	await dialogo.getByLabel("Tarjeta").check({ force: true });
	await expect(dialogo.getByText(/Faltan \$\s8\.50\./)).toHaveCount(0);
	await dialogo.getByLabel("Efectivo").check({ force: true });
	await dialogo.getByLabel("Recibido").fill("50");
	await expect(dialogo).toContainText(/Cambio\s*\$\s1\.50/);
	await dialogo.getByRole("button", { name: /^Cobrar/ }).click();
	await expect(dialogo).toBeHidden();
	expect(cobros).toEqual([{ ruta: "/pedidos/a1b2c3d4-0000-4000-8000-000000000001/cobrar", cuerpo: { metodoPagoId: 1, montoRecibido: 50 } }]);
	// Al cerrar la cuenta se ofrece la factura; sin pedirla no se manda nada.
	await page.getByRole("dialog", { name: "¿El cliente quiere factura?" }).getByRole("button", { name: "No, gracias" }).click();
	await expect(porCobrar).toHaveCount(1);
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Mesa 4 cobrada");
	await contexto.close();
});

test("al cerrar la cuenta ofrece la factura: valida los datos fiscales y la manda a la cola", async ({ browser }) => {
	const { contexto, page, solicitudes } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: /^Cobrar \$\s48\.50 de Mesa 4$/ }).click();
	const cobro = page.getByRole("dialog", { name: "Cobrar Mesa 4" });
	await cobro.getByLabel("Recibido").fill("50");
	await cobro.getByRole("button", { name: /^Cobrar/ }).click();
	const factura = page.getByRole("dialog", { name: "¿El cliente quiere factura?" });
	await expect(factura).toContainText("Mesa 4 quedó cobrada");
	await factura.getByRole("button", { name: "Pedir factura" }).click();
	await expect(factura.getByText("La razón social es requerida.")).toBeVisible();
	expect(solicitudes).toHaveLength(0);
	await factura.getByLabel("RFC").fill("eku9003173c9");
	await factura.getByLabel("Razón social").fill("Escuela Kemper Urgate");
	await factura.getByLabel("Régimen fiscal").selectOption("601");
	await factura.getByLabel("Código postal fiscal").fill("42501");
	await factura.getByRole("button", { name: "Pedir factura" }).click();
	await expect(factura).toBeHidden();
	expect(solicitudes).toEqual([
		{ ordenId: "a1b2c3d4-0000-4000-8000-000000000001", rfc: "EKU9003173C9", razonSocial: "Escuela Kemper Urgate", usoCfdi: "G03", regimenFiscal: "601", codigoPostalFiscal: "42501" },
	]);
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Factura solicitada");
	await contexto.close();
});

test("una parte de una cuenta dividida no ofrece factura todavía", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: /^Cobrar .* de Mesa 7$/ }).click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 7" });
	await dialogo.getByLabel("Dividir la cuenta").selectOption("2");
	await dialogo.getByText("Tarjeta").click();
	await dialogo.getByRole("button", { name: /^Cobrar \$\s100\.00$/ }).click();
	await expect(dialogo).toBeHidden();
	await expect(page.getByRole("dialog", { name: "¿El cliente quiere factura?" })).toHaveCount(0);
	await contexto.close();
});

test("cuentas en servicio: se ven aparte con su estado y se pueden cobrar por adelantado (paridad con la móvil)", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const main = page.locator("main");
	const enServicio = main.getByRole("list", { name: "Cuentas en servicio" }).getByRole("listitem");
	await expect(enServicio).toHaveCount(1);
	await expect(enServicio.first()).toContainText("Mesa 2");
	await expect(enServicio.first()).toContainText("En preparación");
	await expect(main.getByRole("list", { name: "Cuentas por cobrar" })).not.toContainText("Mesa 2");
	await main.getByRole("button", { name: /^Cobrar \$\s150\.00 de Mesa 2$/ }).click();
	await expect(page.getByRole("dialog", { name: "Cobrar Mesa 2" })).toBeVisible();
	await contexto.close();
});

test("cerrar caja: la diferencia del corte se ve en vivo, como en la móvil", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: "Cerrar caja" }).click();
	const dialogo = page.getByRole("dialog", { name: "Cerrar caja" });
	const campo = dialogo.getByLabel("Efectivo contado");
	await campo.fill("1350");
	await expect(dialogo.getByRole("status")).toHaveText("Cuadra");
	await campo.fill("1300.5");
	await expect(dialogo.getByRole("status")).toHaveText(/^Faltan \$\s49\.50$/);
	await campo.fill("1400");
	await expect(dialogo.getByRole("status")).toHaveText(/^Sobran \$\s50\.00$/);
	await contexto.close();
});

test("detalle de venta: lo cobrado en la caja abre el consumo y cada pago con recibido, cambio, hora y quién cobró", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const id = "a1b2c3d4-0000-4000-8000-000000000009";
	await page.route("**/caja/cobros", (r) =>
		r.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify([
				{ id: 2, ordenId: id, folio: null, mesa: "S02", tipo: "mesa", monto: 100, propina: 0, metodo: "Transferencia", creadoEn: "2026-12-04T23:22:00Z" },
				{ id: 1, ordenId: id, folio: null, mesa: "S02", tipo: "mesa", monto: 100, propina: 20, metodo: "Efectivo", creadoEn: "2026-12-04T23:20:00Z" },
			]),
		}),
	);
	await page.route(`**/pedidos/${id}`, (r) =>
		r.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({
				id, folio: null, mesa: "S02", tipo: "mesa", mesero: "Mesero Prueba", numComensales: 2, tiempoApertura: "2026-12-04T21:42:00Z", total: "200.00", pagado: "200.00",
				items: [{ id: 1, cantidad: 2, precioUnitario: "100.00", subtotal: "200.00", notas: null, platillo: { nombre: "Cajita kids" } }],
				pagos: [
					{ id: 1, metodo: "Efectivo", monto: "100.00", propina: "20.00", recibido: "200.00", cambio: "80.00", referencia: null, cajero: "Cajero Prueba", creadoEn: "2026-12-04T23:20:00Z" },
					{ id: 2, metodo: "Transferencia", monto: "100.00", propina: "0.00", recibido: "100.00", cambio: "0.00", referencia: "SPEI-1", cajero: "Cajero Prueba", creadoEn: "2026-12-04T23:22:00Z" },
				],
			}),
		}),
	);
	await page.reload();
	const ventas = page.locator("main").getByRole("list", { name: "Ventas cobradas" }).getByRole("listitem");
	// Una cuenta dividida es una sola venta, con sus dos formas de pago y el total con propina.
	await expect(ventas).toHaveCount(1);
	await expect(ventas).toContainText("Transferencia, Efectivo");
	await expect(ventas).toContainText(/\$\s220\.00/);
	await ventas.getByRole("button", { name: "Ver el detalle de la venta de Mesa S02" }).click();
	const dialogo = page.getByRole("dialog", { name: "Detalle de venta" });
	await expect(dialogo.getByRole("table")).toContainText("Cajita kids");
	await expect(dialogo).toContainText("Mesero Prueba");
	const pagos = dialogo.getByRole("region", { name: "Pagos" }).getByRole("listitem");
	await expect(pagos.first()).toContainText(/Recibido\s*\$\s200\.00/);
	await expect(pagos.first()).toContainText(/Cambio\s*\$\s80\.00/);
	await expect(pagos.first()).toContainText("Cajero Prueba");
	await expect(pagos.nth(1)).toContainText("SPEI-1");
	await expect(dialogo).toContainText(/Total cobrado\s*\$\s220\.00/);
	await contexto.close();
});

test("una cuenta cobrada a medias muestra y suma solo lo que falta", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	await page.route("**/pedidos/admin/recent", (r) =>
		r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(CUENTAS.map((c) => (c.table === "Mesa 7" ? { ...c, pagado: 120 } : c))) }),
	);
	await page.reload();
	const main = page.locator("main");
	await expect(main.getByRole("button", { name: /^Cobrar \$\s200\.00 de Mesa 7$/ })).toBeVisible();
	await expect(main.getByRole("article", { name: "Por cobrar" })).toContainText(/\$\s248\.50/);
	await contexto.close();
});

test("con tarjeta no pide lo recibido y envía la propina; la búsqueda filtra", async ({ browser }) => {
	const { contexto, page, cobros } = await abrir(browser);
	const main = page.locator("main");
	// Primero la lista del API: escribir antes de que hidrate el panel se pierde en WebKit.
	await expect(main.getByRole("list", { name: "Cuentas por cobrar" }).getByRole("listitem")).toHaveCount(2);
	await main.getByRole("searchbox", { name: "Buscar por cuenta, mesa o cliente" }).fill("luis");
	await expect(main.getByRole("list", { name: "Cuentas por cobrar" }).getByRole("listitem")).toHaveCount(1);
	await main.getByRole("button", { name: /^Cobrar .* de Mesa 7$/ }).click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 7" });
	await dialogo.getByText("Tarjeta").click();
	await expect(dialogo.getByLabel("Recibido")).toHaveCount(0);
	await dialogo.getByRole("spinbutton", { name: /^Propina/ }).fill("30");
	await dialogo.getByRole("button", { name: /^Cobrar/ }).click();
	await expect(dialogo).toBeHidden();
	expect(cobros[0].cuerpo).toEqual({ metodoPagoId: 2, propina: 30 });
	await contexto.close();
});

test("propina sugerida por porcentaje, como la móvil: llena el campo y se puede cambiar", async ({ browser }) => {
	const { contexto, page, cobros } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: /^Cobrar .* de Mesa 7$/ }).click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 7" });
	await dialogo.getByText("Tarjeta").click();
	await dialogo.getByRole("button", { name: "15 %" }).click();
	// Sobre lo que se cobra ahora: Mesa 7 ya pagó $120 y faltan $200 → 15 % = $30.
	await expect(dialogo.getByRole("spinbutton", { name: /^Propina/ })).toHaveValue("30.00");
	await expect(dialogo.getByRole("button", { name: "15 %" })).toHaveAttribute("aria-pressed", "true");
	await dialogo.getByRole("button", { name: /^Cobrar/ }).click();
	await expect(dialogo).toBeHidden();
	expect(cobros[0].cuerpo).toEqual({ metodoPagoId: 2, propina: 30 });
	await contexto.close();
});

test("cuenta dividida en partes iguales sobre lo que falta, con referencia de la terminal (paridad con la móvil)", async ({ browser }) => {
	const { contexto, page, cobros } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: /^Cobrar .* de Mesa 7$/ }).click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 7" });
	await expect(dialogo).toContainText(/Falta por cobrar\s*\$\s200\.00/);
	await dialogo.getByLabel("Dividir la cuenta").selectOption("2");
	await expect(dialogo).toContainText(/Esta parte: \$\s100\.00/);
	await dialogo.getByText("Tarjeta").click();
	await dialogo.getByLabel(/^Referencia o folio/).fill("AUT-4821");
	await dialogo.getByRole("button", { name: /^Cobrar \$\s100\.00$/ }).click();
	await expect(dialogo).toBeHidden();
	expect(cobros[0].cuerpo).toEqual({ metodoPagoId: 2, monto: 100, referencia: "AUT-4821" });
	await contexto.close();
});

test("cuenta por platillo: cobra lo elegido con su etiqueta, como la móvil", async ({ browser }) => {
	const { contexto, page, cobros } = await abrir(browser);
	await page.locator("main").getByRole("button", { name: /^Cobrar .* de Mesa 7$/ }).click();
	const dialogo = page.getByRole("dialog", { name: "Cobrar Mesa 7" });
	await dialogo.getByLabel("Dividir la cuenta").selectOption("platillos");
	await dialogo.getByText("Tarjeta").click();
	await dialogo.getByRole("button", { name: /^Cobrar \$\s0\.00$/ }).click();
	await expect(dialogo).toContainText("Elige los platillos que paga esta persona.");
	await dialogo.getByRole("spinbutton", { name: /^Paella valenciana/ }).fill("1");
	await expect(dialogo).toContainText(/Esta parte: \$\s80\.00/);
	await dialogo.getByRole("button", { name: /^Cobrar \$\s80\.00$/ }).click();
	await expect(dialogo).toBeHidden();
	expect(cobros[0].cuerpo).toEqual({ metodoPagoId: 2, monto: 80, etiqueta: "1× Paella valenciana" });
	await contexto.close();
});

test("con la caja cerrada lo avisa y ofrece abrirla", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, 1024, {}, { abierta: false });
	const main = page.locator("main");
	await expect(main.getByText("Tu caja está cerrada.")).toBeVisible();
	await expect(main.getByRole("button", { name: "Abrir caja" })).toBeVisible();
	await contexto.close();
});

for (const tema of ["oscuro", "claro"] as const) {
	for (const [ancho, tamanoTexto] of [
		[360, "muy-grande"],
		[768, "normal"],
		[1024, "normal"],
		[1440, "normal"],
	] as const) {
		test(`axe, sin desbordar y captura: ${ancho} px, tema ${tema}`, async ({ browser }, info) => {
			const { contexto, page } = await abrir(browser, ancho, { tema, tamanoTexto });
			await expect(page.locator("main").getByRole("list", { name: "Cuentas por cobrar" })).toBeVisible();
			const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
			expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
			await page.screenshot({ path: `test-results/caja/${info.project.name}/caja-${tema}-${ancho}.png`, fullPage: true, animations: "disabled" });
			await contexto.close();
		});
	}
}

test("«Ver cálculo»: cada cifra de las tarjetas se rehace desde su desglose (P1.4)", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	await expect(page.locator("main").getByRole("button", { name: /^Ver cálculo de / }).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
	expect(await comprobarCalculos(page)).toHaveLength(4);
	await contexto.close();
});
