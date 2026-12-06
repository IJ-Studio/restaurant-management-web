/**
 * components/ui/index.ts
 *
 * Primitivas de interfaz del sistema de diseño (DESIGN.md § Components).
 * Uso: import { Boton, Tarjeta } from "@/components/ui"
 */

export { AnuncioFormulario } from "./AnuncioFormulario";
export { AreaTexto, Campo, MensajeError, Selector } from "./Campo";
export { Aviso } from "./Aviso";
export { CampoTrampa } from "./CampoTrampa";
export { Casilla, Interruptor } from "./Casilla";
export { Boton } from "./Boton";
export { BotonEnlace } from "./BotonEnlace";
export { BotonVolver } from "./BotonVolver";
export { Buscador } from "./Buscador";
export { CerrarDialogo, Dialogo, PanelLateral } from "./Dialogo";
export { DialogoConfirmacion, useConfirmacion } from "./DialogoConfirmacion";
export { Esqueleto, EsqueletoLineas, ZonaCargando } from "./Esqueleto";
export { EstadoError } from "./EstadoError";
export { EstadoInsignia, EstadoSelector } from "./EstadoSelector";
export { ESTADOS, type ClaveEstado } from "./estados";
export { EstadoVacio } from "./EstadoVacio";
export { GraficaBarras, GraficaDonut, GraficaLinea } from "./graficas";
export { Indicador } from "./Indicador";
export { Imagen } from "./Imagen";
export { Insignia } from "./Insignia";
export { MigasDePan } from "./MigasDePan";
export { Paginacion } from "./Paginacion";
export { Pestanas } from "./Pestanas";
export { ProveedorNotificaciones, useNotificaciones, VistaNotificacion } from "./Notificacion";
export { RegionDesplazable } from "./RegionDesplazable";
export { Tabla } from "./Tabla";
export { Tarjeta } from "./Tarjeta";
