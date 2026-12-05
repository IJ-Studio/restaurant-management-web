import type { Metadata } from "next";
import { UsuariosAdmin } from "@/features/dashboard/admin/usuarios/UsuariosAdmin";

export const metadata: Metadata = { title: "Usuarios · Administración" };

/** Usuarios (PLAN 5.13) y, en su pestaña, la nómina. La pestaña abierta sale de `?vista=`. */
export default async function PaginaUsuarios({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
	const { vista } = await searchParams;
	return <UsuariosAdmin vista={vista} />;
}
