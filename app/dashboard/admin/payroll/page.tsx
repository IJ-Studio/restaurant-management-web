import type { Metadata } from "next";
import { Nomina } from "@/features/dashboard/admin/nomina/Nomina";

export const metadata: Metadata = { title: "Nómina · Administración" };

/** Personal y nómina en una sola pantalla (grupo «Finanzas» de la barra lateral). */
export default function PaginaNomina() {
	return <Nomina />;
}
