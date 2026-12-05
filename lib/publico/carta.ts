/**
 * Carta del API normalizada (`GET /menu/categories/with-products`): categorías con sus platos,
 * descartando lo que no tenga id o nombre. Módulo puro, sin `server-only`: lo usan la landing (en el
 * servidor) y los paneles de sala y carta (en el navegador).
 */
export interface PlatoCarta {
	id: number;
	nombre: string;
	descripcion?: string;
	precio: number | null;
	imagenUrl?: string;
	/** Solo `false`: agotado (sin existencias o deshabilitado). */
	disponible?: false;
}

export interface CategoriaCarta {
	id: number;
	nombre: string;
	/** `comida` o `bebida` según el API; ausente si la categoría aún no está clasificada. */
	tipo?: "comida" | "bebida";
	/** Foto de la categoría (la sube el admin); ausente si no tiene. */
	imagenUrl?: string;
	platillos: PlatoCarta[];
}

import { presentarCarta } from "@/lib/formato/caja";

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const cifra = (v: unknown) => {
	const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
	return Number.isFinite(n) ? n : null;
};

export function normalizarCarta(crudos: unknown): CategoriaCarta[] {
	if (!Array.isArray(crudos)) return [];
	const datos = presentarCarta(crudos);
	return datos.flatMap((c): CategoriaCarta[] => {
		if (!c || typeof c !== "object") return [];
		const categoria = c as Record<string, unknown>;
		const platillos = (Array.isArray(categoria.platillos) ? categoria.platillos : []).flatMap((p): PlatoCarta[] => {
			if (!p || typeof p !== "object") return [];
			const plato = p as Record<string, unknown>;
			const nombre = texto(plato.nombre);
			const id = cifra(plato.id);
			if (!nombre || id === null) return [];
			return [{ id, nombre, descripcion: texto(plato.descripcion) || undefined, precio: cifra(plato.precio), imagenUrl: texto(plato.imagenUrl) || undefined, ...(plato.disponible === false ? { disponible: false as const } : {}) }];
		});
		const id = cifra(categoria.id);
		const nombre = texto(categoria.nombre);
		const tipo = categoria.tipo === "comida" || categoria.tipo === "bebida" ? categoria.tipo : undefined;
		const imagenUrl = texto(categoria.imagenUrl);
		return id === null || !nombre ? [] : [{ id, nombre, ...(tipo ? { tipo } : {}), ...(imagenUrl ? { imagenUrl } : {}), platillos }];
	});
}
