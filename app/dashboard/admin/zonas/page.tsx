import type { Metadata } from "next";
import { ZonasAdmin } from "@/features/dashboard/admin/zonas/ZonasAdmin";

export const metadata: Metadata = { title: "Zonas · Administración" };

/** Zonas del salón en administración. */
export default function PaginaZonasAdmin() {
	return <ZonasAdmin />;
}
