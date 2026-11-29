"use client";

import { useEffect, useSyncExternalStore } from "react";
import { iniciarInstalacion, modoInstalacion, suscribirInstalacion, type ModoInstalacion } from "./instalacion";

/** Modo de instalación disponible ahora: `nativo`, `ios` o `null` (instalada o sin soporte). */
export function useInstalacion(): ModoInstalacion {
	useEffect(iniciarInstalacion, []);
	return useSyncExternalStore(suscribirInstalacion, modoInstalacion, () => null);
}
