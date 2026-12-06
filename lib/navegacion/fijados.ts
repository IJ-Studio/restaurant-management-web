"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

interface RespuestaFijados {
	claves: string[];
}

/**
 * Apartados fijados de la barra lateral. Viven en el API por usuario (`/profile/fijados`) para que la
 * app móvil los comparta. Cambia al instante y guarda en segundo plano; si el guardado falla,
 * regresa a la lista anterior. Mientras carga (o si falla la lectura) no hay fijados.
 */
export function useFijados() {
	const [claves, setClaves] = useState<string[]>([]);
	const actuales = useRef<string[]>([]);

	const poner = useCallback((siguiente: string[]) => {
		actuales.current = siguiente;
		setClaves(siguiente);
	}, []);

	useEffect(() => {
		let vigente = true;
		apiFetch<RespuestaFijados>("/profile/fijados")
			.then((r) => vigente && poner(r.claves))
			.catch(() => undefined);
		return () => {
			vigente = false;
		};
	}, [poner]);

	const alternar = useCallback(
		(clave: string) => {
			const previas = actuales.current;
			const siguiente = previas.includes(clave) ? previas.filter((c) => c !== clave) : [...previas, clave];
			poner(siguiente);
			apiFetch<RespuestaFijados>("/profile/fijados", { method: "PUT", body: JSON.stringify({ claves: siguiente }) }).catch(() => poner(previas));
		},
		[poner],
	);

	return { claves, alternar };
}
