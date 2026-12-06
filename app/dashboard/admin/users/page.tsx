import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UsuariosAdmin } from "@/features/dashboard/admin/usuarios/UsuariosAdmin";

export const metadata: Metadata = { title: "Personal · Administración" };

/** Personal (PLAN 5.13). La nómina tiene pantalla propia: el enlace antiguo `?vista=nomina` lleva a ella. */
export default async function PaginaUsuarios({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
	const { vista } = await searchParams;
	if (vista === "nomina") redirect("/dashboard/admin/payroll");
	return <UsuariosAdmin />;
}
