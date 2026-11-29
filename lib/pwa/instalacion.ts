/**
 * Instalación de la app (PWA), compartida por el aviso flotante y el menú lateral: guarda el evento
 * `beforeinstallprompt` (Chrome, Edge, Android) para usarlo cuando la persona lo pida. En iOS Safari
 * no existe: ahí solo se explica cómo agregarla a inicio. Si ya está instalada, no se ofrece.
 */

// Evento no estándar de Chromium; TypeScript no lo incluye en lib.dom.
interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type ModoInstalacion = "nativo" | "ios" | null;

let evento: BeforeInstallPromptEvent | null = null;
let ios = false;
let iniciado = false;
const avisos = new Set<() => void>();
const avisar = () => avisos.forEach((f) => f());

const instalada = () =>
	window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const esIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Empieza a escuchar una sola vez (se llama al montar el aviso o el menú). */
export function iniciarInstalacion() {
	if (iniciado || typeof window === "undefined") return;
	iniciado = true;
	if (instalada()) return;
	if (esIos()) {
		ios = true;
		avisar();
		return;
	}
	window.addEventListener("beforeinstallprompt", (e) => {
		e.preventDefault();
		evento = e as BeforeInstallPromptEvent;
		avisar();
	});
	window.addEventListener("appinstalled", () => {
		evento = null;
		avisar();
	});
}

export function suscribirInstalacion(f: () => void) {
	avisos.add(f);
	return () => avisos.delete(f);
}

export const modoInstalacion = (): ModoInstalacion => (evento ? "nativo" : ios ? "ios" : null);

/** Abre el diálogo del navegador; si la persona acepta, la opción desaparece. */
export async function instalar(): Promise<"accepted" | "dismissed" | null> {
	const e = evento;
	if (!e) return null;
	await e.prompt();
	const { outcome } = await e.userChoice;
	// El evento solo sirve una vez: si no instaló, el navegador volverá a ofrecerlo más tarde.
	evento = null;
	avisar();
	return outcome;
}
