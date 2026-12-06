"use client";

import type { TextosSitio } from "@/lib/publico/sitio-cliente";
import { useSitio } from "@/lib/publico/useSitio";

/** Texto de la landing que el administrador puede cambiar (`/sitio`); mientras tanto o sin él, el de siempre. */
export function TextoSitio({ campo, porDefecto }: { campo: keyof TextosSitio; porDefecto: string }) {
	return useSitio()?.textos[campo] || porDefecto;
}
