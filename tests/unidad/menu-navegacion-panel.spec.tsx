import { test, expect } from "@playwright/test";
import { renderToStaticMarkup } from "react-dom/server";
import { ADMIN_NAV_SECTIONS } from "../../config/navigation/admin.nav";
import { BarraSuperiorPanel } from "../../components/paneles/BarraSuperiorPanel";
import { MenuNavegacionPanel } from "../../components/paneles/MenuNavegacionPanel";
import { PreferenciasProvider } from "../../components/providers/PreferenciasProvider";

// Menú de los paneles por debajo de 1024 px: un botón que abre la navegación en un panel lateral. Sin navegador.
const NAV = "Navegación del panel de administración";
const menu = () => renderToStaticMarkup(<MenuNavegacionPanel secciones={ADMIN_NAV_SECTIONS} etiqueta={NAV} />);

test.describe("menú de navegación del panel", () => {
	test("cerrado: solo el botón, con nombre, y sin la navegación en la página", () => {
		const html = menu();
		expect(html).toContain("Abrir la navegación");
		expect(html).toContain('data-prueba="abrir-navegacion-panel"');
		expect(html).toContain('aria-haspopup="dialog"');
		expect(html).toContain('aria-expanded="false"');
		expect(html).not.toContain("<nav");
		expect(html).not.toContain("Existencias");
	});

	test("el botón solo existe por debajo de 1024 px y mide 44 px", () => {
		const html = menu();
		expect(html).toContain("lg:hidden");
		expect(html).toContain("min-w-11");
		expect(html).toContain("min-h-11");
	});
});

test.describe("barra superior con menú", () => {
	const barra = (conMenu: boolean) =>
		renderToStaticMarkup(
			<PreferenciasProvider>
				<BarraSuperiorPanel nombrePanel="Administración" usuario={{ nombre: "Laura Méndez", rol: "Administradora" }} menu={conMenu ? <button>MENU-MARCA</button> : undefined} />
			</PreferenciasProvider>,
		);

	test("el botón va al inicio de la barra, antes del nombre del panel", () => {
		const html = barra(true);
		expect(html).toContain("MENU-MARCA");
		expect(html.indexOf("MENU-MARCA")).toBeLessThan(html.indexOf("Administración"));
	});

	test("sin menú (caja, cocina y sala) la barra queda como antes", () => {
		const html = barra(false);
		expect(html).not.toContain("MENU-MARCA");
		expect(html).toContain("Administración");
	});

	test("el nombre del panel, si se trunca, se lee completo en el título", () => {
		expect(barra(false)).toContain('title="Administración"');
	});
});
