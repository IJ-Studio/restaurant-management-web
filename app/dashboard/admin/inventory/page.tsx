import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Inventario } from "@/features/dashboard/admin/inventario/Inventario";

export const metadata: Metadata = { title: "Inventario · Administración" };

/** Inventario (PLAN 5.7). Las mermas ya no son una pestaña: el enlace antiguo `?vista=mermas` lleva a su pantalla. */
export default async function PaginaInventario({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
	const { vista } = await searchParams;
	if (vista === "mermas") redirect("/dashboard/admin/inventory/mermas");
	return <Inventario />;
}
