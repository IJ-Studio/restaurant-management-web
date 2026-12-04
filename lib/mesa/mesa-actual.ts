/**
 * La mesa en la que está el cliente, guardada en el navegador (`num_mesa`, la misma clave que ya
 * usaba `/menu/pedido` y que borra el cierre de sesión). El QR de la mesa trae solo su id
 * (`/menu?mesa=<id>`); el API identifica la mesa por su número, así que se traduce con `GET /mesas`.
 */
export const CLAVE_MESA = "num_mesa";

export const mesaGuardada = (): string | null => (typeof window === "undefined" ? null : localStorage.getItem(CLAVE_MESA));

export function guardarMesa(numero: string) {
	localStorage.setItem(CLAVE_MESA, numero);
}

/** El id del QR a la mesa activa; `null` si no existe, está desactivada o no hay conexión. */
export async function mesaPorId(id: number, pedir: typeof fetch = fetch): Promise<{ id: number; numero: string } | null> {
	if (!Number.isInteger(id) || id < 1) return null;
	try {
		const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
		const res = await pedir(`${api}/mesas`, { cache: "no-store" });
		if (!res.ok) return null;
		const mesas = (await res.json()) as { id: number; numero: string; activa?: boolean | null }[];
		const m = Array.isArray(mesas) ? mesas.find((x) => Number(x.id) === id && x.activa !== false) : undefined;
		return m ? { id: Number(m.id), numero: String(m.numero) } : null;
	} catch {
		return null;
	}
}
