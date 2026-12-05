import type { ReactNode } from "react";

// Datos personales: siempre por petición y sin caché, como «Tu cuenta».
export const dynamic = "force-dynamic";

export default function LayoutMisReservas({ children }: { children: ReactNode }) {
	return children;
}
