import type { Metadata } from "next";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Nomina } from "@/features/dashboard/admin/nomina/Nomina";

export const metadata: Metadata = { title: "Nómina · Administración" };

/** Nómina: pantalla propia, en el grupo «Finanzas» de la barra lateral. */
export default function PaginaNomina() {
	return (
		<PlantillaPanel titulo="Nómina" descripcion="El personal en nómina, sus sueldos y movimientos.">
			<Nomina />
		</PlantillaPanel>
	);
}
