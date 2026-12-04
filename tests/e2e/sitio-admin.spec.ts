import { test, expect, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { archivoSesion } from "./roles";
import { CAMPOS_TEXTO } from "@/lib/publico/sitio-cliente";

const TEXTOS_VACIOS = Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, null]));

// Sitio web en administración (P1.5): `GET/PUT /sitio` simulados.
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

const SITIO = {
	portada: [{ url: "https://res.cloudinary.com/dcb1tspbj/image/upload/v1/ElQuijote/landing/a.jpg", publicId: "ElQuijote/landing/a", alt: "Comedor" }],
	login: null,
	registro: null,
	colorRespaldo: "#2B2119",
	telefono: "+52 771 702 8172",
	whatsapp: null,
	landing: { menu: [21], galeria: [] },
};
const CARTA = [
	{ id: 1, nombre: "TACOS", tipo: "comida", platillos: [{ id: 21, nombre: "TACOS DE PASTOR", precio: 25 }, { id: 22, nombre: "TACOS DE SUADERO", precio: 25 }] },
	{ id: 2, nombre: "POSTRES", tipo: "comida", platillos: [{ id: 31, nombre: "FLAN", precio: 60 }, { id: 32, nombre: "PAY DE QUESO", precio: 70 }] },
];

async function abrir(browser: Browser, respuestaPut?: { status: number; cuerpo: unknown }) {
	const contexto = await browser.newContext({ storageState: archivoSesion("admin"), viewport: { width: 1440, height: 900 } });
	const page = await contexto.newPage();
	const envios: unknown[] = [];
	await page.route(
		(url) => url.origin === "http://localhost:3100" && url.pathname === "/sitio",
		async (r) => {
			if (r.request().method() === "PUT") {
				const cuerpo = r.request().postDataJSON();
				envios.push(cuerpo);
				const resp = respuestaPut ?? { status: 200, cuerpo: { ...SITIO, ...cuerpo } };
				return r.fulfill({ status: resp.status, contentType: "application/json", body: JSON.stringify(resp.cuerpo) });
			}
			return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SITIO) });
		},
	);
	await page.route(
		(url) => url.origin === "http://localhost:3100" && url.pathname === "/menu/categories/with-products",
		(r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(CARTA) }),
	);
	await page.goto("/dashboard/admin/sitio", { waitUntil: "load" });
	await expect(page.getByRole("heading", { level: 1, name: "Sitio web" })).toBeVisible();
	return { contexto, page, envios };
}

test("edita portada, contacto y guarda con PUT /sitio", async ({ browser }) => {
	const { contexto, page, envios } = await abrir(browser);
	const main = page.locator("main");
	await expect(main.getByLabel("Descripción de la imagen (foto 1 de la portada)")).toHaveValue("Comedor");
	await main.getByLabel("Teléfono").fill("+52 771 111 2233");
	await main.getByLabel(/^WhatsApp/).fill("7711112233");
	await main.getByLabel(/^Titular de «Portada»/).fill("  Sabor de Huejutla ");
	await main.getByLabel(/^Título de «Menú»/).fill("Lo mejor de la casa");
	await main.getByRole("button", { name: "Añadir foto a la portada" }).click();
	await main.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Sitio web guardado");
	// La foto añadida sin imagen no se envía.
	expect(envios).toEqual([{ portada: SITIO.portada, login: null, registro: null, colorRespaldo: "#2B2119", telefono: "+52 771 111 2233", whatsapp: "7711112233", textos: { ...TEXTOS_VACIOS, titulo: "Sabor de Huejutla", menuTitulo: "Lo mejor de la casa" }, landing: { menu: [21], galeria: [] } }]);
	const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
	expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
	await contexto.close();
});

test("la dirección del restaurante se edita y se envía en una línea", async ({ browser }) => {
	const { contexto, page, envios } = await abrir(browser);
	const main = page.locator("main");
	await main.getByLabel("Dirección").fill("  Av. Juárez 10, Centro, Huejutla de Reyes, Hgo., C.P. 43000 ");
	await main.getByRole("button", { name: "Guardar cambios" }).click();
	await expect.poll(() => envios.length).toBe(1);
	expect(envios[0]).toMatchObject({ direccion: "Av. Juárez 10, Centro, Huejutla de Reyes, Hgo., C.P. 43000" });
	await contexto.close();
});

test("los errores de validación del API se muestran sin la ruta del campo", async ({ browser }) => {
	const { contexto, page } = await abrir(browser, {
		status: 400,
		cuerpo: { statusCode: 400, message: "Datos inválidos.", details: ["Escribe un teléfono válido (10 dígitos o con lada).", "portada.0.La imagen debe estar en la nube del restaurante."] },
	});
	await page.locator("main").getByRole("button", { name: "Guardar cambios" }).click();
	const alerta = page.locator("main").getByRole("alert");
	await expect(alerta).toContainText("Escribe un teléfono válido (10 dígitos o con lada).");
	await expect(alerta).toContainText("La imagen debe estar en la nube del restaurante.");
	await expect(alerta).not.toContainText("portada.0.");
	await contexto.close();
});

test("elige los platillos de «Platos de la casa» y de la galería; «Automático» los deja a la página", async ({ browser }) => {
	const { contexto, page, envios } = await abrir(browser);
	const main = page.locator("main");
	await expect(main.getByLabel("Platos de la casa: lugar 1")).toHaveValue("21");
	await expect(main.getByLabel("Platos de la casa: lugar 2")).toHaveValue("0");
	await main.getByLabel("Platos de la casa: lugar 2").selectOption({ label: "Postres · Flan" });
	await main.getByLabel("Galería de «Nosotros»: lugar 1").selectOption("22");
	await main.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Sitio web guardado");
	expect((envios[0] as { landing: unknown }).landing).toEqual({ menu: [21, 31], galeria: [22] });
	await contexto.close();
});

test("muestra las fotos y los textos que se ven hoy, y permite más de 4 platillos", async ({ browser }) => {
	const { contexto, page, envios } = await abrir(browser);
	const main = page.locator("main");
	// Sin foto propia de inicio de sesión: se ve la de siempre.
	await expect(main.getByText("Así se ve hoy: la foto de siempre.").first()).toBeVisible();
	// Los textos muestran el que se ve hoy (el de siempre, porque no hay guardado).
	await expect(main.getByLabel(/^Título de «Menú»/)).toHaveValue("Platos de la casa");
	// Al llenar los 4 lugares aparece un 5.º.
	for (const [i, valor] of [["2", "22"], ["3", "31"]] as const) await main.getByLabel(`Platos de la casa: lugar ${i}`).selectOption(valor);
	await expect(main.getByLabel("Platos de la casa: lugar 5")).toHaveCount(0);
	await main.getByLabel("Platos de la casa: lugar 4").selectOption("32");
	await expect(main.getByLabel("Platos de la casa: lugar 5")).toBeVisible();
	await main.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(page.locator('section[aria-label="Notificaciones"]')).toContainText("Sitio web guardado");
	// Un texto igual al de siempre no se guarda como propio.
	const cuerpo = envios[0] as { textos: Record<string, string | null>; landing: unknown };
	expect(cuerpo.textos.menuTitulo).toBeNull();
	expect(cuerpo.landing).toEqual({ menu: [21, 22, 31, 32], galeria: [] });
	await contexto.close();
});
