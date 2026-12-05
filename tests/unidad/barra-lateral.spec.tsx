import { test, expect } from "@playwright/test";
import { renderToStaticMarkup } from "react-dom/server";
import { ADMIN_NAV_SECTIONS } from "../../config/navigation/admin.nav";
import { NavegacionPanel } from "../../components/paneles/NavegacionPanel";

// Barra lateral de los paneles: expandida y contraída (solo iconos). Sin navegador.
const pintar = (soloIconos: boolean, ruta = "/dashboard/admin/inventory/suppliers") =>
	renderToStaticMarkup(<NavegacionPanel secciones={ADMIN_NAV_SECTIONS} etiqueta="Navegación del panel de administración" soloIconos={soloIconos} rutaActual={ruta} />);
const enlaces = (html: string) => [...html.matchAll(/<a [^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);

test.describe("barra lateral contraída", () => {
	test("las diez entradas siguen ahí, cada una con su nombre, aunque solo se vean los iconos", () => {
		const a = enlaces(pintar(true));
		expect(a).toHaveLength(10);
		for (const nombre of ["Inicio", "Reservas", "Mesas", "Carta", "Promociones", "Personal y nómina", "Facturas", "Sitio web"]) {
			const uno = a.find((x) => x.includes(`title="${nombre}"`));
			expect(uno, nombre).toBeTruthy();
			expect(uno).toContain(`<span class="solo-lectores">${nombre}</span>`);
			expect(uno).toContain("<svg");
		}
	});

	test("los hijos de un grupo llevan el nombre del grupo para no ser ambiguos", () => {
		const html = pintar(true);
		expect(html).toContain('title="Inventario: existencias"');
		expect(html).toContain('title="Inventario: proveedores"');
	});

	test("sin rótulos de grupo a la vista: solo un filete entre grupos, y la activa marcada", () => {
		const html = pintar(true);
		expect(html).not.toContain("uppercase"); // los rótulos «Servicio» y «Gestión» no se pintan
		expect(html).not.toMatch(/<p[ >]/);
		expect(html).toContain("border-t");
		expect(html.match(/aria-current="page"/g)).toHaveLength(1);
		expect(enlaces(html).find((x) => x.includes('aria-current="page"'))).toContain("Inventario: proveedores");
	});

	test("los enlaces miden 44 px y no llevan transición", () => {
		for (const a of enlaces(pintar(true))) {
			expect(a).toContain("size-11");
			expect(a).not.toContain("transition");
		}
	});
});

test.describe("barra lateral expandida", () => {
	test("con rótulos de grupo, textos a la vista y los hijos bajo su grupo", () => {
		const html = pintar(false);
		expect(html).toContain("Servicio");
		expect(html).toContain("Gestión");
		expect(html).toContain(">Existencias<");
		expect(html).not.toContain("solo-lectores");
		expect(enlaces(html)).toHaveLength(10);
	});
});
