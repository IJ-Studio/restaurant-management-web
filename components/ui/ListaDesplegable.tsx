"use client";

import { useCallback, useId, useMemo, useState, type Key, type ReactNode } from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Boton } from "./Boton";

/**
 * Lista de elementos desplegables (acordeón) para pantallas con muchos registros: cada uno carga
 * compacto, con su resumen en una línea, y se abre para ver el detalle y las acciones.
 *
 * - El resumen es un `<button aria-expanded aria-controls>` de 44 px: no lleva controles dentro.
 * - `useDesplegables` guarda cuáles están abiertos y da «Desplegar todo / Contraer todo» sobre los
 *   que se ven (los filtrados), sin tocar los demás.
 * - Sin animaciones: abrir y cerrar es inmediato.
 */
export function useDesplegables(claves: Key[]) {
	const [abiertos, setAbiertos] = useState<ReadonlySet<Key>>(() => new Set());
	const alternar = useCallback((clave: Key) => {
		setAbiertos((previos) => {
			const nuevos = new Set(previos);
			if (nuevos.has(clave)) nuevos.delete(clave);
			else nuevos.add(clave);
			return nuevos;
		});
	}, []);
	const todosAbiertos = useMemo(() => claves.length > 0 && claves.every((c) => abiertos.has(c)), [claves, abiertos]);
	const alternarTodos = useCallback(() => {
		setAbiertos((previos) => {
			const nuevos = new Set(previos);
			if (claves.length > 0 && claves.every((c) => previos.has(c))) for (const c of claves) nuevos.delete(c);
			else for (const c of claves) nuevos.add(c);
			return nuevos;
		});
	}, [claves]);
	return { abiertos, alternar, todosAbiertos, alternarTodos };
}

/** Botón global: abre todos los elementos que se ven, o los cierra si ya están todos abiertos. */
export function BotonDesplegarTodo({ todosAbiertos, alternarTodos, deshabilitado }: { todosAbiertos: boolean; alternarTodos: () => void; deshabilitado?: boolean }) {
	return (
		<Boton variante="secundario" tamano="compacto" icono={todosAbiertos ? <ChevronsDownUp /> : <ChevronsUpDown />} onClick={alternarTodos} deshabilitado={deshabilitado} data-prueba="desplegar-todo">
			{todosAbiertos ? "Contraer todo" : "Desplegar todo"}
		</Boton>
	);
}

export interface ListaDesplegableProps<T> {
	/** Nombre de la lista para lectores de pantalla. */
	leyenda: string;
	items: T[];
	claveItem: (item: T) => Key;
	/** Lo que se ve con el elemento cerrado: una línea con lo esencial (sin controles). */
	resumen: (item: T) => ReactNode;
	/** Lo que se ve al abrirlo. */
	detalle: (item: T) => ReactNode;
	/** Acciones del elemento, al pie del detalle. */
	acciones?: (item: T) => ReactNode;
	abiertos: ReadonlySet<Key>;
	alAlternar: (clave: Key) => void;
	className?: string;
}

export function ListaDesplegable<T>({ leyenda, items, claveItem, resumen, detalle, acciones, abiertos, alAlternar, className }: ListaDesplegableProps<T>) {
	const base = useId();
	return (
		<ul aria-label={leyenda} className={cn("m-0 flex list-none flex-col gap-2 p-0", className)}>
			{items.map((item) => {
				const clave = claveItem(item);
				const abierto = abiertos.has(clave);
				const idPanel = `${base}-${clave}`;
				return (
					<li key={clave} data-abierto={abierto || undefined} className="rounded-tarjeta border border-borde-sutil bg-superficie">
						<button
							type="button"
							aria-expanded={abierto}
							aria-controls={idPanel}
							onClick={() => alAlternar(clave)}
							className="flex min-h-11 w-full items-center gap-3 rounded-tarjeta px-4 py-2 text-start font-texto text-(length:--texto-pequeno) text-texto-principal al-pasar:bg-superficie-cafe focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foco"
						>
							<span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">{resumen(item)}</span>
							<ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 stroke-[1.5]", abierto && "rotate-180")} />
						</button>
						{abierto && (
							<div id={idPanel} className="flex flex-col gap-3 border-t border-borde-sutil px-4 py-3">
								{detalle(item)}
								{acciones && <div className="flex flex-wrap gap-2">{acciones(item)}</div>}
							</div>
						)}
					</li>
				);
			})}
		</ul>
	);
}
