import { test, expect, type Browser } from "@playwright/test";
import { archivoSesion } from "./roles";

// Mis reservas (/reservations/mias): con sesión de cliente y el API simulado.
test.skip(process.env.E2E_MODO === "dev", "se comprueba contra el build de producción");

const enDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const base = { numComensales: 2, estatus: "confirmada", ocasion: null, peticionesEspeciales: null, motivoCancelacion: null, mesaNumero: "4", limiteCambios: enDias(1) };
const RESERVAS = [
	{ ...base, id: "a1", fechaHora: enDias(2), modificable: true },
	{ ...base, id: "b2", fechaHora: enDias(-3), estatus: "completada", modificable: false },
];

async function abrir(browser: Browser) {
	const contexto = await browser.newContext({ storageState: archivoSesion("cliente") });
	const page = await contexto.newPage();
	const envios: { url: string; cuerpo: unknown }[] = [];
	await page.route(
		(url) => url.origin === "http://localhost:3100" && !url.pathname.startsWith("/_next"),
		async (r) => {
			const p = r.request();
			if (!["fetch", "xhr"].includes(p.resourceType()) || p.headers()["rsc"]) return r.fallback();
			const url = new URL(p.url());
			if (["PATCH", "POST"].includes(p.method())) envios.push({ url: `${p.method()} ${url.pathname}`, cuerpo: JSON.parse(p.postData() ?? "{}") });
			const cuerpo = url.pathname.endsWith("/auth/me")
				? { user: { id: "41", name: "Ana", roleName: "cliente" } }
				: url.pathname === "/reservations/mias"
					? RESERVAS
					: url.pathname === "/reglas"
						? { utcOffsetMin: -360, reservas: { comensalesMax: 50, diasMaxAdelanto: 60 }, horario: [], diasEspeciales: [] }
						: {};
			await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(cuerpo) });
		},
	);
	await page.goto("/reservations/mias", { waitUntil: "load" });
	return { contexto, page, envios };
}

test("lista las propias y solo las vigentes se pueden cambiar", async ({ browser }) => {
	const { contexto, page } = await abrir(browser);
	const proximas = page.getByRole("region", { name: "Próximas" });
	await expect(proximas.getByRole("button", { name: "Editar" })).toBeVisible();
	await expect(page.getByRole("region", { name: "Anteriores" }).getByRole("button")).toHaveCount(0);
	await contexto.close();
});

test("cancelar pide confirmación y manda el motivo", async ({ browser }) => {
	const { contexto, page, envios } = await abrir(browser);
	await page.getByRole("button", { name: "Cancelar reserva" }).click();
	const dialogo = page.getByRole("alertdialog", { name: "¿Cancelar tu reserva?" });
	await dialogo.getByLabel("Motivo").fill("Cambio de planes");
	await dialogo.getByRole("button", { name: "Cancelar reserva" }).click();
	await expect.poll(() => envios).toEqual([{ url: "POST /reservations/mias/a1/cancelar", cuerpo: { motivo: "Cambio de planes" } }]);
	await contexto.close();
});
