let enCurso = false;

/**
 * El API respondió 401 a una petición que llevaba sesión: ya no vale (caducó o se cerró). Se limpia
 * como al cerrar sesión y se va a /login para volver luego a esta misma pantalla. Una sola vez,
 * aunque fallen a la vez varias peticiones de la pantalla.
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
