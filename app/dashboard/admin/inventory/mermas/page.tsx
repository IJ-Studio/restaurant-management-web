import type { Metadata } from "next";
import { Mermas } from "@/features/dashboard/admin/inventario/Mermas";

export const metadata: Metadata = { title: "Mermas · Administración" };

export default function PaginaMermas() {
	return <Mermas />;
}
