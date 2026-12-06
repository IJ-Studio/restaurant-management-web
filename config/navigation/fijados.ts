import type { NavItem, SidebarSection } from "./tipos";

/** Rótulo del grupo que reúne los apartados fijados por la persona. */
export const ETIQUETA_FIJADOS = "Fijados";

/**
 * Aplica los apartados fijados: los saca de su grupo (sin borrarlos del catálogo) y los reúne arriba,
 * en el grupo «Fijados», en el orden en que se fijaron. Al desfijar vuelven a su grupo original porque
 * `secciones` no se modifica. Un hijo fijado sale como entrada suelta (sin su padre); un grupo que se
 * queda sin entradas desaparece. Las claves que ya no existen se ignoran.
 */
export function conFijados(secciones: SidebarSection[], claves: readonly string[]): SidebarSection[] {
	if (claves.length === 0) return secciones;
	const fijables = new Map<string, NavItem>();
	for (const s of secciones) {
		for (const item of s.items) {
			if (item.children?.length) item.children.forEach((h) => fijables.set(h.key, h));
			else fijables.set(item.key, item);
		}
	}
	const fijados = claves.flatMap((c) => {
		const item = fijables.get(c);
		return item ? [item] : [];
	});
	if (fijados.length === 0) return secciones;
	const claveFijada = new Set(fijados.map((i) => i.key));

	const restantes = secciones
		.map((s) => ({
			...s,
			items: s.items.flatMap((item): NavItem[] => {
				if (!item.children?.length) return claveFijada.has(item.key) ? [] : [item];
				const hijos = item.children.filter((h) => !claveFijada.has(h.key));
				return hijos.length > 0 ? [{ ...item, children: hijos }] : [];
			}),
		}))
		.filter((s) => s.items.length > 0);
	return [{ label: ETIQUETA_FIJADOS, items: fijados }, ...restantes];
}

/** Claves de las entradas que se pueden fijar (hojas con enlace). */
export function clavesFijables(secciones: SidebarSection[]): string[] {
	return secciones.flatMap((s) => s.items.flatMap((i) => (i.children?.length ? i.children.map((h) => h.key) : [i.key])));
}
