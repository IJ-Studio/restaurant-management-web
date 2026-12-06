/**
 * Primera fila de los paneles (DESIGN.md § Paneles): como mucho cuatro indicadores compactos y del
 * mismo ancho. Desde 1024 px van en una sola línea; por debajo, de dos en dos (2 + 2, sin huérfanas).
 * Con tres indicadores, `REJILLA_TRES_INDICADORES` (tres en línea desde 640 px, uno por fila en móvil).
 */
export const REJILLA_INDICADORES = "grid grid-cols-2 gap-(--espacio-sm) lg:grid-cols-4";
/** Ya no hay protagonista: los cuatro miden lo mismo y van en una sola línea desde 1024 px. */
export const INDICADOR_PROTAGONISTA = "";

export const REJILLA_TRES_INDICADORES = "grid grid-cols-1 gap-(--espacio-sm) sm:grid-cols-3";
export const PROTAGONISTA_DE_TRES = "";
