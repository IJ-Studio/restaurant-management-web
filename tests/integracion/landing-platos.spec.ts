import { test, expect } from "@playwright/test";

/**
 * Platillos de la landing contra el API local: el admin los elige en Sitio web, la landing (que se
 * arma en el servidor) los muestra en ese orden y cada tarjeta lleva a la ficha, donde se pide a
 * domicilio o en mesa. Deja la selección como estaba al terminar. Solo contra el API local.
 */
const API = process.env.API_URL ?? "http://localhost:10000";
test.skip(!/^http:\/\/(localhost|127\.0\.0\.1)/.test(API), "solo contra el API local");
test.setTimeout(180_000);

test("el admin elige, la landing los muestra en ese orden y cada uno lleva a su ficha", async ({ page }) => {
	await page.goto("/login");
	await page.getByLabel("Correo").fill("admin@prueba.local");
	await page.getByLabel("Contraseña").fill(process.env.CLAVE_PRUEBAS ?? "Prueba#2026");
	await page.getByRole("button", { name: "Iniciar sesión" }).click();
	await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
	const token = await page.evaluate(() => localStorage.getItem("authToken"));
	const antes = await (await fetch(`${API}/sitio`)).json();

	// Dos platillos de la carta real, en orden inverso al de la carta.
	const carta = (await (await fetch(`${API}/menu/categories/with-products`)).json()) as { nombre: string; platillos: { id: number; nombre: string }[] }[];
	const platos = carta.flatMap((c) => c.platillos.map((p) => ({ ...p, categoria: c.nombre })));
	const [a, b] = [platos[platos.length - 1], platos[0]];

	try {
		await page.goto("/dashboard/admin/sitio");
		const main = page.locator("main");
		await main.getByLabel("Platos de la casa: lugar 1").selectOption(String(a.id));
		await main.getByLabel("Platos de la casa: lugar 2").selectOption(String(b.id));
		for (const i of [3, 4]) await main.getByLabel(`Platos de la casa: lugar ${i}`).selectOption("0");
		await main.getByRole("button", { name: "Guardar cambios" }).click();
		await expect(page.getByText("Sitio web guardado").first()).toBeVisible();

		await page.goto("/");
		const tarjetas = page.locator('section#menu [data-prueba="platos-menu"] > li');
		await expect(tarjetas).toHaveCount(2);
		const enlaces = tarjetas.locator("a");
		expect(await enlaces.evaluateAll((e) => e.map((x) => x.getAttribute("href")))).toEqual([`/menu/producto/${a.id}`, `/menu/producto/${b.id}`]);

		// Clic en la tarjeta (no solo en el nombre) → ficha con los dos modos de pedir.
		// Sobre la foto: el enlace estirado cubre toda la tarjeta.
		await tarjetas.first().click({ position: { x: 60, y: 100 } });
		await page.waitForURL(`**/menu/producto/${a.id}`);
		await expect(page.getByRole("button", { name: /Pedir en mesa/ })).toBeVisible();
		await expect(page.getByRole("button", { name: /domicilio/i }).first()).toBeVisible();
	} finally {
		// Deja la selección como estaba.
		await fetch(`${API}/sitio`, {
			method: "PUT",
			headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
			body: JSON.stringify({
				portada: antes.portada,
				login: antes.login,
				registro: antes.registro,
				colorRespaldo: antes.colorRespaldo,
				telefono: antes.telefono ?? "+52 771 702 8172",
				whatsapp: antes.whatsapp,
				textos: antes.textos,
				landing: antes.landing ?? { menu: [], galeria: [] },
			}),
		});
	}
});
