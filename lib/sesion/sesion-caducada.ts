const API = process.env.NEXT_PUBLIC_API_URL ?? "";
/** Token de renovación (de un solo uso) que entrega el API al entrar; caduca mucho después que el de acceso. */
export const CLAVE_RENOVACION = "refreshToken";

let enCurso = false;
let renovando: Promise<string | null> | null = null;

/** Guarda la sesión que entrega el API, al entrar o al renovarla. */
export function guardarSesion(datos: { accessToken?: unknown; refreshToken?: unknown }): void {
	if (typeof datos.accessToken !== "string") return;
	document.cookie = `session=${datos.accessToken}; path=/; max-age=86400; samesite=strict`;
	localStorage.setItem("authToken", datos.accessToken);
	if (typeof datos.refreshToken === "string") localStorage.setItem(CLAVE_RENOVACION, datos.refreshToken);
}

/**
 * Renueva la sesión sin contraseña (el token de acceso dura una hora). Devuelve el token nuevo, o
 * null si no se pudo (sin token de renovación o ya no vale). Sin red, rechaza: eso no cierra la
 * sesión. Una sola renovación a la vez aunque fallen varias peticiones juntas.
 */
export function renovarSesion(): Promise<string | null> {
	if (typeof window === "undefined") return Promise.resolve(null);
	renovando ??= (async () => {
		const refreshToken = localStorage.getItem(CLAVE_RENOVACION);
		if (!refreshToken || !API) return null;
		const res = await fetch(`${API}/auth/refresh`, {
			method: "POST",
			cache: "no-store",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ refreshToken }),
		});
		if (!res.ok) return null;
		const datos = (await res.json()) as { accessToken?: unknown; refreshToken?: unknown };
		guardarSesion(datos);
		return typeof datos.accessToken === "string" ? datos.accessToken : null;
	})().finally(() => {
		renovando = null;
	});
	return renovando;
}

/**
 * La sesión ya no vale y no se pudo renovar: se limpia como al cerrar sesión y se va a /login para
 * volver luego a esta misma pantalla. Una sola vez, aunque fallen a la vez varias peticiones.
 */
export function sesionCaducada(): void {
	if (typeof window === "undefined" || enCurso) return;
	enCurso = true;
	const destino = `${location.pathname}${location.search}`;
	void import("./cerrar-sesion")
		.then(({ limpiarSesionDelNavegador }) => limpiarSesionDelNavegador())
		.finally(() => location.replace(`/login?callbackUrl=${encodeURIComponent(destino)}`));
}

/** 401 de una petición con token que no es de `/auth/*` (allí un 401 es «contraseña incorrecta»). */
export const esSesionCaducada = (estado: number, ruta: string, conToken: boolean) => estado === 401 && conToken && !ruta.startsWith("/auth/");

/**
 * Ante un 401 por sesión caducada: renueva y dice si conviene repetir la petición; si no se pudo
 * renovar, cierra la sesión. Sin red, ni repite ni cierra.
 */
export async function trasSesionCaducada(): Promise<boolean> {
	const nuevo = await renovarSesion().catch(() => undefined);
	if (nuevo) return true;
	if (nuevo === null) sesionCaducada();
	return false;
}
