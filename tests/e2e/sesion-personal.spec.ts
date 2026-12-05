import { test, expect } from "@playwright/test";
import { archivoSesion } from "./roles";

// Con la sesión del personal abierta, el sitio público no lo trata como comensal: entrar y «Tu cuenta»
// lo llevan a su panel, y el menú de la cabecera ofrece «Ir a mi panel».
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

/** El API simulado responde vacío; `/api/auth/me` dice quién es. */
async function abrir(browser: import("@playwright/test").Browser, rol: "admin" | "cliente") {
	const contexto = await browser.newContext({ storageState: archivoSesion(rol), viewport: { width: 1440, height: 900 } });
	const page = await contexto.newPage();
	await page.route(
		(u) => u.origin === "http://localhost:3100" && !u.pathname.startsWith("/_next"),
		async (r) => {
			const p = r.request();
			if (!["fetch", "xhr"].includes(p.resourceType()) || p.headers()["rsc"]) return r.fallback();
			const usuario = { id: "1", name: "Laura", lastname: "Méndez", email: "laura@elquijote.mx", roleName: rol };
			await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(new URL(p.url()).pathname.endsWith("/auth/me") ? { user: usuario } : []) });
		},
	);
	return { contexto, page };
}

test("personal: /login, /register y /profile llevan a su panel; un enlace directo a su panel se respeta", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin");
	for (const ruta of ["/login", "/register", "/profile", "/login?callbackUrl=%2F%2Fejemplo.com", "/login?callbackUrl=%2Fdashboard%2Fcajero"]) {
		await page.goto(ruta);
		await expect(page, ruta).toHaveURL(/\/dashboard\/admin$/);
	}
	await page.goto("/login?callbackUrl=%2Fdashboard%2Fadmin%2Fusers");
	await expect(page).toHaveURL(/\/dashboard\/admin\/users$/);
	await contexto.close();
});

test("personal: en el sitio público, la cuenta ofrece «Ir a mi panel» en lugar de «Tu cuenta»", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "admin");
	await page.goto("/", { waitUntil: "load" });
	await page.getByRole("button", { name: "Tu cuenta, Laura" }).click();
	const menu = page.getByRole("dialog", { name: "Tu cuenta" });
	await expect(menu.getByRole("link", { name: "Ir a mi panel" })).toHaveAttribute("href", "/dashboard");
	await expect(menu.getByRole("link", { name: "Tu cuenta" })).toHaveCount(0);
	await expect(menu.getByRole("link", { name: "Mis reservas" })).toHaveCount(0); // el personal no tiene reservas de comensal
	await contexto.close();
});

test("comensal: /login lo regresa al sitio y «Tu cuenta» sigue siendo su perfil", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, "cliente");
	await page.goto("/login");
	await expect(page).toHaveURL(/\/$/);
	await page.goto("/profile");
	await expect(page).toHaveURL(/\/profile$/);
	await contexto.close();
});
