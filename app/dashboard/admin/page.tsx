import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InicioAdmin } from "@/features/dashboard/admin/inicio/InicioAdmin";

export const metadata: Metadata = { title: "Inicio · Administración" };

/** Inicio de administración (PLAN 5.2, D-27). El panel abierto sale de `?panel=` para pintar ya el correcto. */
export default async function PaginaInicioAdmin({ searchParams }: { searchParams: Promise<{ panel?: string }> }) {
	const { panel } = await searchParams;
	// La nómina tiene pantalla propia: los enlaces guardados a la pestaña antigua siguen funcionando.
	if (panel === "nomina") redirect("/dashboard/admin/payroll");
	if (panel === "caja") redirect("/dashboard/admin/caja");
	return <InicioAdmin />;
}
