import { test, expect, type BrowserContext } from "@playwright/test";
import { MENSAJES } from "@/lib/validacion";

/**
 * Humo de la demo (lunes 30-nov) con la web real contra el API local: reservar desde la página
 * pública con tres errores típicos y luego con datos válidos; el admin confirma y cancela con y sin
 * motivo. Solo contra el API local (se omite si API_URL no es localhost).
 */
const API = process.env.API_URL ?? "http://localhost:10000";
test.skip(!/^http:\/\/(localhost|127\.0\.0\.1)/.test(API), "solo contra el API local");
test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const nombreDia = (f: string) =>
	new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${f}T12:00:00Z`));
const diaRestaurante = (n: number) => new Date(Date.now() - 360 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);
// Una sola sesión por corrida: el API admite 5 inicios de sesión por minuto.
let sesion: Awaited<ReturnType<BrowserContext["storageState"]>>;
test.beforeAll(async ({ browser }) => {
	const page = await browser.newPage();
	await page.goto("/login");
	await page.getByLabel("Correo").fill("admin@prueba.local");
	await page.getByLabel("Contraseña").fill(process.env.CLAVE_PRUEBAS ?? "Prueba#2026");
	await page.getByRole("button", { name: "Iniciar sesión" }).click();
	await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
	sesion = await page.context().storageState();
	await page.close();
});

const NOMBRE = `Humo Demo ${["Uno", "Dos", "Tres", "Cuatro", "Cinco"][Math.floor(Math.random() * 5)]}`;

test("reservar: tres errores típicos junto a su campo y luego una reserva válida", async ({ page }) => {
	await page.goto("/reservations");
	await page.getByLabel("Nombre completo", { exact: true }).fill("A");
	await page.getByLabel("Teléfono", { exact: true }).fill("477123456");
	await page.getByLabel("Correo", { exact: true }).fill("anaejemplo.mx");
	await page.getByRole("checkbox", { name: /aviso de privacidad/ }).check();
	await page.getByRole("button", { name: "Continuar" }).click();
	for (const m of [MENSAJES.nombreReserva, MENSAJES.telefono, MENSAJES.correo]) await expect(page.getByText(m)).toBeVisible();

	// Se corrige lo escrito sin perder el resto.
	await page.getByLabel("Nombre completo", { exact: true }).fill(NOMBRE);
	await page.getByLabel("Teléfono", { exact: true }).fill(`477${String(Date.now()).slice(-7)}`);
	await page.getByLabel("Correo", { exact: true }).fill("humo@ejemplo.mx");
	await expect(page.getByRole("checkbox", { name: /aviso de privacidad/ })).toBeChecked();
	await page.getByRole("button", { name: "Continuar" }).click();

	await page.getByLabel("Comensales").fill("2");
	await page.getByRole("button", { name: new RegExp(`^${nombreDia(diaRestaurante(2))}$`, "i") }).click();
	await page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).filter({ visible: true }).and(page.locator(":enabled")).last().click();
	await page.getByRole("button", { name: "Ver mesas libres" }).click();
	await page.getByRole("button", { name: /^Mesa / }).and(page.locator(":enabled")).first().click();
	await page.getByRole("button", { name: "Continuar" }).click();
	await expect(page.locator("dl")).toContainText(NOMBRE);
	await page.waitForTimeout(1_100);
	await page.getByRole("button", { name: "Confirmar reserva" }).click();
	await expect(page.getByRole("heading", { name: "Mesa reservada" })).toBeVisible({ timeout: 30_000 });
});

test("admin: confirma, cancela sin motivo (se lo pide) y con motivo; la reserva queda cerrada", async ({ browser }) => {
	const page = await (await browser.newContext({ storageState: sesion })).newPage();
	await page.goto("/dashboard/admin/reservations");
	const main = page.locator("main");
	await main.getByRole("searchbox").first().fill(NOMBRE);

	const abrir = () => main.getByRole("button", { name: new RegExp(`Cambiar estado de ${NOMBRE}`, "i") }).filter({ visible: true }).first().click();
	await abrir();
	let dialogo = page.getByRole("dialog");
	await dialogo.getByLabel("Estado").selectOption("confirmada");
	await expect(dialogo.getByLabel("Estado").locator("option")).not.toContainText(["Completada"]);
	await dialogo.getByRole("button", { name: "Guardar estado" }).click();
	await expect(page.getByText("Estado guardado").first()).toBeVisible();

	await abrir();
	dialogo = page.getByRole("dialog");
	await dialogo.getByLabel("Estado").selectOption("cancelada");
	await dialogo.getByRole("button", { name: "Guardar estado" }).click();
	await expect(dialogo.getByText("Escribe el motivo de la cancelación.")).toBeVisible();
	await dialogo.getByLabel("Motivo de la cancelación").fill("Prueba de humo de la demo");
	await dialogo.getByRole("button", { name: "Guardar estado" }).click();
	await expect(page.getByText("Estado guardado").first()).toBeVisible();
	await expect(main.getByRole("button", { name: new RegExp(`reserva de ${NOMBRE} ya está cerrada`, "i") }).filter({ visible: true }).first()).toBeDisabled();
});

// Va al final: cierra la sesión compartida.
test("sesión caducada a media acción: aviso claro, sin pantalla en blanco ni botón muerto", async ({ browser }) => {
	const page = await (await browser.newContext({ storageState: sesion })).newPage();
	await page.goto("/dashboard/admin/reservations");
	const main = page.locator("main");
	await main.getByRole("button", { name: /^Cambiar estado de / }).filter({ visible: true }).first().click();
	const dialogo = page.getByRole("dialog");
	await dialogo.getByLabel("Estado").selectOption({ index: 1 });
	// La sesión se cierra en el API mientras el diálogo está abierto (otro dispositivo, reinicio de Render…).
	const token = await page.evaluate(() => localStorage.getItem("authToken"));
	expect((await fetch(`${API}/auth/sign-out`, { method: "POST", headers: { authorization: `Bearer ${token}` } })).status).toBeLessThan(300);
	await dialogo.getByRole("button", { name: "Guardar estado" }).click();
	await expect(page.getByText("Tu sesión caducó. Inicia sesión de nuevo y vuelve a intentarlo.").first()).toBeVisible();
	await expect(dialogo.getByRole("button", { name: "Guardar estado" })).toBeEnabled();
});
