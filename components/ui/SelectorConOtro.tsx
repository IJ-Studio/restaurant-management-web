"use client";

import { useState } from "react";
import { Campo, Selector } from "@/components/ui/Campo";

/**
 * Selector con las opciones que ya existen en la base más «Otro», que abre la captura manual.
 * Compara sin distinguir mayúsculas: el API guarda varios textos en mayúsculas.
 */
export interface OpcionConocida {
	valor: string;
	texto: string;
}
const OTRO = "__otro__";
const igual = (a: string, b: string) => a.trim().toLocaleLowerCase("es-MX") === b.trim().toLocaleLowerCase("es-MX");

export function SelectorConOtro({
	etiqueta,
	valor,
	alCambiar,
	opciones,
	vacio,
	maxLength,
	ayuda,
	error,
	opcional,
}: {
	etiqueta: string;
	valor: string;
	alCambiar: (valor: string) => void;
	opciones: OpcionConocida[];
	/** Texto de la opción sin valor («Sin proveedor»); si falta, no se ofrece. */
	vacio?: string;
	maxLength?: number;
	ayuda?: string;
	error?: string;
	opcional?: boolean;
}) {
	const [otro, setOtro] = useState(false);
	// Sin repetidos; el valor actual se ofrece aunque ya no esté en la lista.
	const lista: OpcionConocida[] = [];
	for (const o of opciones) if (o.valor.trim() && !lista.some((x) => igual(x.valor, o.valor) || igual(x.texto, o.texto))) lista.push(o);
	const actual = lista.find((o) => igual(o.valor, valor));
	if (!actual && valor.trim() && !otro) lista.push({ valor, texto: valor });

	return (
		<div className="flex min-w-0 flex-col gap-(--espacio-sm)">
			<Selector
				etiqueta={etiqueta}
				opcional={opcional}
				ayuda={ayuda}
				error={otro ? undefined : error}
				opciones={[...(vacio ? [{ valor: "", texto: vacio }] : []), ...lista, { valor: OTRO, texto: "Otro…" }]}
				value={otro ? OTRO : (actual?.valor ?? valor)}
				onChange={(e) => {
					const v = e.target.value;
					setOtro(v === OTRO);
					alCambiar(v === OTRO ? "" : v);
				}}
			/>
			{otro && <Campo etiqueta={`${etiqueta}: nuevo valor`} value={valor} onChange={(e) => alCambiar(e.target.value)} error={error} maxLength={maxLength} autoComplete="off" />}
		</div>
	);
}
