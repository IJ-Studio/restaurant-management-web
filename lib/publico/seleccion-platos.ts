import type { CategoriaCarta, PlatoCarta } from "./datos-landing";

export interface PlatoDestacado extends PlatoCarta {
	categoria: string;
}

/**
 * Reparte los platos que envía el API entre la sección «Menú» y la galería de «Nosotros»
 * (PLAN 4.4 y 4.5, D-19). Sin inventar nada: solo platos reales, en el orden del API.
 *
 * - **Menú («Platos de la casa»):** solo comida (Prioridad 5.1): las categorías que el API marca
 *   como `comida`; si ninguna está clasificada, las que no son `bebida`. Hasta `enMenu` platos, uno
 *   por categoría mientras se pueda, primero los que traen foto.
 * - **Galería:** hasta `enGaleria` fotos de otros platos, ninguno repetido con el menú.
 */
/** Platillos que eligió el administrador en Sitio web (`GET /sitio` → `landing`); vacío = automático. */
export interface SeleccionLanding {
	menu: number[];
	galeria: number[];
}
export const SIN_SELECCION: SeleccionLanding = { menu: [], galeria: [] };
/** Tope de elegidos por sección (el mismo que valida el API); con más de los que caben, carrusel. */
export const MAX_ELEGIDOS = { menu: 12, galeria: 9 } as const;

/**
 * Con selección del administrador, cada sección muestra esos platillos en su orden (los que ya no
 * están en la carta se saltan); una sección sin elegidos se llena sola como antes.
 */
export function seleccionarPlatos(carta: CategoriaCarta[], elegidos: SeleccionLanding = SIN_SELECCION, enMenu = 4, enGaleria = 3) {
	const porId = new Map(carta.flatMap((c) => c.platillos.map((p): [number, PlatoDestacado] => [p.id, { ...p, categoria: c.nombre }])));
	const elegir = (ids: number[], max: number) => ids.flatMap((id) => porId.get(id) ?? []).slice(0, max);
	const menuElegido = elegir(elegidos.menu, MAX_ELEGIDOS.menu);
	const galeriaElegida = elegir(elegidos.galeria, MAX_ELEGIDOS.galeria);
	const ids = (lista: PlatoDestacado[]) => new Set(lista.map((p) => p.id));
	// Lo automático no repite lo que el administrador ya puso en la otra sección.
	const menu = menuElegido.length ? menuElegido : seleccionAutomatica(carta, enMenu, 0, ids(galeriaElegida)).menu;
	const galeria = galeriaElegida.length ? galeriaElegida : seleccionAutomatica(carta, 0, enGaleria, ids(menu)).galeria;
	return { menu, galeria };
}

function seleccionAutomatica(carta: CategoriaCarta[], enMenu: number, enGaleria: number, excluir = new Set<number>()) {
	const comida = carta.some((c) => c.tipo === "comida") ? carta.filter((c) => c.tipo === "comida") : carta.filter((c) => c.tipo !== "bebida");
	const todos: PlatoDestacado[] = comida.flatMap((c) => c.platillos.filter((p) => !excluir.has(p.id)).map((p) => ({ ...p, categoria: c.nombre })));
	const conFoto = (p: PlatoDestacado) => Boolean(p.imagenUrl);
	const ordenados = [...todos.filter(conFoto), ...todos.filter((p) => !conFoto(p))];

	const menu: PlatoDestacado[] = [];
	const usadas = new Set<string>();
	for (const p of ordenados) {
		if (menu.length === enMenu) break;
		if (!usadas.has(p.categoria)) {
			menu.push(p);
			usadas.add(p.categoria);
		}
	}
	for (const p of ordenados) {
		if (menu.length === enMenu) break;
		if (!menu.includes(p)) menu.push(p);
	}
	const galeria = ordenados.filter((p) => conFoto(p) && !menu.includes(p)).slice(0, enGaleria);
	return { menu, galeria };
}
