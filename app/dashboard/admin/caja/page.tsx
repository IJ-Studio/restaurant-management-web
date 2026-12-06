import type { Metadata } from "next";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { PanelCaja } from "@/features/dashboard/admin/caja/PanelCaja";

export const metadata: Metadata = { title: "Caja y propinas · Administración" };

/** Caja y propinas: pantalla propia, en el grupo «Finanzas» de la barra lateral. */
export default function PaginaCaja() {
	return (
		<PlantillaPanel titulo="Caja y propinas" descripcion="Lo cobrado hoy, los cortes de caja y las propinas que se queda el restaurante.">
			<PanelCaja />
		</PlantillaPanel>
	);
}
