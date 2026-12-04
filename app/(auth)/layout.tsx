import type { Metadata } from "next";
import { MarcoSitio } from "@/components/marca/MarcoSitio";

// Acceso y cuenta: sin la tarjeta de la portada al compartir el enlace (no anuncia la carta ni las reservas).
export const metadata: Metadata = { openGraph: null, twitter: null };

// Cabecera y pie públicos renderizados en el servidor (PLAN 4.1).
export default function Layout({ children }: { children: React.ReactNode }) {
	return <MarcoSitio>{children}</MarcoSitio>;
}
