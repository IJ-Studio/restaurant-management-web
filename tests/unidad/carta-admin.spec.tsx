import { test, expect } from "@playwright/test";
import { renderToStaticMarkup } from "react-dom/server";
import { Tabla } from "../../components/ui/Tabla";
import { CategoriasCarta } from "../../features/dashboard/admin/carta/CategoriasCarta";
import { COLUMNAS_CARTA } from "../../features/dashboard/admin/carta/columnas";
import { EstadoPlatillo, estadoDePlatillo } from "../../features/dashboard/admin/carta/EstadoPlatillo";

// Carta del admin: tabla sin «Preparación», estado mínimo y categorías en vertical. Sin navegador.
const CATEGORIAS = [
	{ id: "1", nombre: "Entradas", total: 12 },
	{ id: "2", nombre: "Arroces y paellas", total: 3 },
];
const lista = (ocultas: boolean) => renderToStaticMarkup(<CategoriasCarta categorias={CATEGORIAS} fotos={<button>FOTOS-MARCA</button>} ocultas={ocultas} alAlternar={() => undefined} />);

test.describe("tabla de la carta", () => {
	test("sin la columna «Preparación»: platillo, precio, etiquetas y estado", () => {
		expect(COLUMNAS_CARTA.map((c) => c.titulo)).toEqual(["Platillo", "Precio", "Etiquetas", "Estado"]);
		expect(COLUMNAS_CARTA.some((c) => c.clave === "preparacion")).toBe(false);
	});

	test("la tabla se muestra según el ancho de su propio bloque, no el de la ventana", () => {
		const html = renderToStaticMarkup(<Tabla leyenda="Platillos de Entradas" tablaDesde="contenedor" columnas={[{ clave: "a", titulo: "A", celda: () => "x" }]} filas={[1]} claveFila={(f) => f} />);
		expect(html).toContain("@container");
		expect(html).toContain("@min-[50rem]:block");
		expect(html).toContain("@min-[50rem]:hidden");
	});

	test("las demás tablas no cambian: sin contenedor y con su punto de corte de siempre", () => {
		const html = renderToStaticMarkup(<Tabla leyenda="Otra" tablaDesde="lg" columnas={[{ clave: "a", titulo: "A", celda: () => "x" }]} filas={[1]} claveFila={(f) => f} />);
		expect(html).not.toContain("@container");
		expect(html).toContain("hidden lg:block");
	});
});

test.describe("estado del platillo", () => {
	test("sin existencias gana al resto; después, disponible o agotado", () => {
		expect(estadoDePlatillo({ available: true, sinExistencias: true })).toBe("sin-existencias");
		expect(estadoDePlatillo({ available: false, sinExistencias: true })).toBe("sin-existencias");
		expect(estadoDePlatillo({ available: true })).toBe("disponible");
		expect(estadoDePlatillo({ available: false })).toBe("agotado");
	});

	test("icono y texto, sin cápsula: nunca solo color", () => {
		for (const [platillo, texto] of [
			[{ available: true }, "Disponible"],
			[{ available: false }, "Agotado"],
			[{ available: true, sinExistencias: true as const }, "Sin existencias"],
		] as const) {
			const html = renderToStaticMarkup(<EstadoPlatillo platillo={platillo} />);
			expect(html).toContain(texto);
			expect(html).toContain("<svg");
			expect(html).toContain('aria-hidden="true"');
			expect(html).not.toMatch(/border|rounded|bg-|uppercase/);
		}
	});
});

test.describe("categorías de la carta", () => {
	test("en vertical, con el botón de fotos encima de la lista y el total de cada una", () => {
		const html = lista(false);
		expect(html.indexOf("FOTOS-MARCA")).toBeGreaterThan(-1);
		expect(html.indexOf("FOTOS-MARCA")).toBeLessThan(html.indexOf('href="#categoria-1"'));
		expect(html).toContain('href="#categoria-1"');
		expect(html).toContain('href="#categoria-2"');
		expect(html).toContain("Arroces y paellas");
		expect(html).toMatch(/flex-col[^"]*"[^>]*>\s*<li/); // lista apilada, no una fila de pastillas
		expect(html).not.toContain("overflow-x-auto");
	});

	test("se puede ocultar: el botón cambia de nombre, la lista de escritorio sale y el de fotos se queda", () => {
		const visibles = lista(false);
		const ocultas = lista(true);
		expect(visibles).toContain("Ocultar categorías");
		expect(ocultas).toContain("Mostrar categorías");
		expect(ocultas).not.toContain("Ocultar categorías");
		expect(ocultas).toContain("FOTOS-MARCA");
		const navs = (h: string) => h.match(/<nav /g)?.length ?? 0;
		expect(navs(visibles)).toBe(2); // columna (desde 1024 px) y desplegable (por debajo)
		expect(navs(ocultas)).toBe(1); // solo el desplegable
		expect(visibles).toContain('data-ocultas="false"');
		expect(ocultas).toContain('data-ocultas="true"');
	});

	test("por debajo de 1024 px, desplegable cerrado de entrada; el botón de ocultar solo existe desde 1024 px", () => {
		const html = lista(false);
		expect(html).toMatch(/<details[^>]*lg:hidden/);
		expect(html).not.toMatch(/<details[^>]*\sopen/);
		expect(html).toContain("Categorías (2)");
		expect(html).toMatch(/hidden items-center gap-2 lg:flex/);
	});

	test("sin animaciones en el botón de ocultar", () => {
		expect(lista(false)).toContain("transition-none");
	});
});
