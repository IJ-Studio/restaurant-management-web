"use client";

import type { ReactNode } from "react";
import type { CategoriaCarta } from "@/lib/publico/carta";
import { seleccionarPlatos, type SeleccionLanding } from "@/lib/publico/seleccion-platos";
import { useBorradorSitio } from "@/lib/publico/useSitio";
import { MenuLanding } from "./MenuLanding";
import { Nosotros } from "./Nosotros";

/** Solo para la vista previa: los platillos siguen la elección del borrador. */
type Datos = { carta: CategoriaCarta[]; seleccion: SeleccionLanding };

function usePlatos({ carta, seleccion }: Datos) {
	const borrador = useBorradorSitio();
	return seleccionarPlatos(carta, borrador?.landing ?? seleccion);
}

export function NosotrosEnVivo(datos: Datos) {
	return <Nosotros galeria={usePlatos(datos).galeria} />;
}

export function MenuEnVivo({ error, ...datos }: Datos & { error?: ReactNode }) {
	return <MenuLanding platos={usePlatos(datos).menu} error={error} />;
}
