import { test, expect } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { aE164, crearEsquemaReservaHorario, esquemaReservaContacto } from "@/lib/validacion";
import { estadosSiguientes } from "@/lib/reservas/estados";

/**
 * Lado web de las pruebas cruzadas, contra el API local real: se omite sin CRUZADAS_API_URL y se
 * niega a correr si no es local. La móvil corre la misma lista en su
 * src/features/reservations/__tests__/cruzadas.integration.test.ts; scripts/cruzadas/tabla.mjs une ambas.
 */
const API = process.env.CRUZADAS_API_URL ?? "";
if (API) {
	const u = new URL(API);
	if (u.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(u.hostname)) throw new Error("CRUZADAS_API_URL no es local: se aborta.");
}
test.skip(!API, "Sin CRUZADAS_API_URL");

type Json = Record<string, unknown>;
async function http(metodo: string, ruta: string, cuerpo?: unknown, token?: string) {
	const r = await fetch(`${API}${ruta}`, {
		method: metodo,
		headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
		body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
	});
	const texto = await r.text();
	return { status: r.status, body: (texto ? JSON.parse(texto) : {}) as Json };
}
async function sesion(rol: string): Promise<string> {
	for (;;) {
		const r = await http("POST", "/auth/sign-in", { email: `${rol}@prueba.local`, password: "Prueba#2026" });
		if (r.status !== 429) return r.body.accessToken as string;
		await new Promise((ok) => setTimeout(ok, 61_000));
	}
}
/** Mismo cálculo que `instanteDelRestaurante` (SelectorDiaHora): hora del restaurante → ISO. */
const instante = (fecha: string, hora: string, utcOffsetMin: number) => new Date(Date.parse(`${fecha}T${hora}:00Z`) - utcOffsetMin * 60_000).toISOString();
const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
/** Motivo que muestra el API (o su primer detalle), como `mensajeDeError`. */
const motivo = (b: Json) => (b.message === "Datos inválidos." && Array.isArray(b.details) ? String(b.details[0]) : (b.message as string | undefined));

test("X-04 · la misma lista de entradas por el formulario de la web y por el API", async () => {
	const reglas = (await http("GET", "/reglas")).body as { utcOffsetMin: number };
	const entradas = JSON.parse(readFileSync(join(process.cwd(), "scripts/cruzadas/entradas-reserva.json"), "utf8")) as {
		caso: string; nombre: string; telefono: string; correo: string; comensales: number; horasDesdeAhora?: number; hora?: string;
	}[];
	const resultados = [];
	for (const [i, e] of entradas.entries()) {
		// La web reserva 8 días adelante y la móvil 9: el mismo teléfono a la misma hora sería un doble envío.
		const fecha = e.horasDesdeAhora !== undefined ? new Date(Date.now() + e.horasDesdeAhora * 3_600_000).toISOString().slice(0, 10) : dia(8);
		// Una media hora distinta por entrada: el mismo teléfono a la misma hora sería un doble envío (G-09).
		const hora = e.hora ?? `${String(10 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
		const contacto = esquemaReservaContacto.safeParse({ clienteNombre: e.nombre, lada: "+52", clienteTelefono: e.telefono, clienteEmail: e.correo, privacidad: true });
		const horario = crearEsquemaReservaHorario(50).safeParse({ fecha, hora, numComensales: e.comensales, peticionesEspeciales: "", ocasion: "" });
		// Día y hora: la web solo ofrece las horas que GET /reservations/horas marca disponibles.
		const horas = (await http("GET", `/reservations/horas?fecha=${fecha}&numComensales=${Number.isInteger(e.comensales) && e.comensales >= 1 && e.comensales <= 50 ? e.comensales : 2}`)).body as {
			motivo: string | null; horas: { hora: string; disponible: boolean; motivo: string | null }[];
		};
		const ofrecida = horas.horas?.find((h) => h.hora === hora);
		const mensaje = !contacto.success ? contacto.error.issues[0].message : !horario.success ? horario.error.issues[0].message : !ofrecida?.disponible ? `no se ofrece esa hora (${ofrecida?.motivo ?? horas.motivo ?? "fuera de horario"})` : null;
		const api = await http("POST", "/reservations", {
			clienteNombre: e.nombre,
			clienteTelefono: aE164("+52", e.telefono),
			clienteEmail: e.correo,
			fechaHora: instante(fecha, hora, reglas.utcOffsetMin),
			numComensales: e.comensales,
			peticionesEspeciales: "",
			ocasion: "",
		});
		resultados.push({ caso: e.caso, bloquea: mensaje !== null, mensaje, api: { status: api.status, mensaje: api.status >= 400 ? motivo(api.body) : undefined } });
		// Regla de alineación: la web nunca deja pasar lo que el API rechaza.
		if (api.status >= 400) expect({ caso: e.caso, bloquea: mensaje !== null, api: api.status }).toEqual({ caso: e.caso, bloquea: true, api: api.status });
	}
	const salida = process.env.CRUZADAS_SALIDA;
	if (salida) {
		mkdirSync(salida, { recursive: true });
		writeFileSync(join(salida, "web.json"), JSON.stringify(resultados, null, 2));
	}
});

test("X-08 · contrato: cada fila real trae lo que leen ReservasAdmin y ReservasSala", async () => {
	const token = await sesion("admin");
	const filas = (await http("GET", "/reservations", undefined, token)).body as unknown as Json[];
	expect(filas.length).toBeGreaterThan(0);
	const claves = ["id", "clienteNombre", "clienteEmail", "clienteTelefono", "fechaHora", "numComensales", "mesaNumero", "canal", "ocasion", "peticionesEspeciales", "estatus", "motivoCancelacion"];
	for (const f of filas.slice(0, 50)) expect(Object.keys(f)).toEqual(expect.arrayContaining(claves));
	const conMesa = filas.find((f) => f.mesaId !== null);
	expect(typeof conMesa?.mesaNumero).toBe("string");
});

test("X-02 · lo que ofrece el admin web lo acepta el API, y lo que no ofrece lo rechaza", async () => {
	const token = await sesion("admin");
	const reglas = (await http("GET", "/reglas")).body as { utcOffsetMin: number };
	const creada = await http("POST", "/reservations", {
		clienteNombre: "Prueba Cruzada",
		clienteTelefono: `+52477${String(Date.now()).slice(-7)}`,
		clienteEmail: "cruzada@ejemplo.mx",
		fechaHora: instante(dia(1), "18:00", reglas.utcOffsetMin),
		numComensales: 2,
	});
	expect(creada.status).toBe(201);
	const id = creada.body.id as string;
	const ofrecidos = estadosSiguientes("pendiente", creada.body.fechaHora as string);
	expect(ofrecidos).not.toContain("completada");
	expect((await http("PATCH", `/reservations/${id}`, { estatus: "completada" }, token)).status).toBe(409);
	expect((await http("PATCH", `/reservations/${id}`, { estatus: ofrecidos[0] }, token)).status).toBe(200);
});

test("X-03 · un pedido del mesero (como la app) muestra en caja el total de la carta, sin IVA recalculado", async () => {
	const mesero = await sesion("mesero");
	const menu = (await http("GET", "/menu")).body as unknown as { id: number; precio: string | number; disponible?: boolean }[];
	const [a, b] = menu.filter((p) => p.disponible !== false).slice(0, 2);
	const pedido = await http("POST", "/pedidos/mesa", { mesa: "A10", numComensales: 2, items: [{ platilloId: a.id, cantidad: 2 }, { platilloId: b.id, cantidad: 1 }] }, mesero);
	expect(pedido.status, JSON.stringify(pedido.body).slice(0, 200)).toBe(201);
	const detalle = (await http("GET", `/pedidos/${pedido.body.ordenId as string}`, undefined, mesero)).body as {
		total: string | number;
		items: { cantidad: number; precioUnitario: string | number; platillo?: { nombre: string } }[];
	};
	// La mesa puede traer partidas de antes (es una cuenta abierta): el total debe ser la suma exacta.
	const suma = detalle.items.reduce((t, i) => t + Number(i.precioUnitario) * i.cantidad, 0);
	// Ni la web ni la app recalculan impuestos: muestran este total (el precio de la carta ya los incluye).
	expect(Number(detalle.total)).toBeCloseTo(suma, 2);
	expect(detalle.items.some((i) => Number(i.precioUnitario) === Number(a.precio))).toBe(true);
});
