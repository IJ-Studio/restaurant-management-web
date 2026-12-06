/**
 * Navegación del administrador (PLAN-AMPLIACION D-27, D-29 y D-30).
 *
 * - D-30: sin «Sistema» (predicción, base de datos, configuración y «acerca de»).
 * - Grupo «Finanzas»: Nómina (pantalla propia), Caja y propinas (panel del Inicio) y Facturas. Mermas, hija de Inventario. Reportes está oculto.
 * - D-29: las entradas con hijos no se pliegan; sus hijos se ven siempre.
 *
 * Solo datos: la barra lateral y la navegación móvil los pintan con `NavegacionPanel`.
 */
import { createElement, type FC } from "react";
import { Armchair, Banknote, CalendarDays, FileText, Globe, HandCoins, LayoutDashboard, LayoutGrid, Package, PackageMinus, Tag, Truck, Users, UtensilsCrossed, Boxes } from "lucide-react";
import type { SidebarSection } from "./tipos";

const icono = (Icono: FC<{ "aria-hidden"?: boolean }>) => createElement(Icono, { "aria-hidden": true });

export const ADMIN_NAV_SECTIONS: SidebarSection[] = [
	{
		label: "Servicio",
		items: [
			{ key: "inicio", label: "Inicio", icon: icono(LayoutDashboard), href: "/dashboard/admin" },
			{ key: "reservas", label: "Reservas", icon: icono(CalendarDays), href: "/dashboard/admin/reservations" },
			{ key: "mesas", label: "Mesas", icon: icono(Armchair), href: "/dashboard/admin/mesas" },
			{ key: "zonas", label: "Zonas", icon: icono(LayoutGrid), href: "/dashboard/admin/zonas" },
			{ key: "carta", label: "Carta", icon: icono(UtensilsCrossed), href: "/dashboard/admin/menu" },
			{ key: "promociones", label: "Promociones", icon: icono(Tag), href: "/dashboard/admin/promociones" },
		],
	},
	{
		label: "Gestión",
		items: [
			{
				key: "inventario",
				label: "Inventario",
				icon: icono(Package),
				children: [
					{ key: "existencias", label: "Existencias", icon: icono(Boxes), href: "/dashboard/admin/inventory" },
					{ key: "proveedores", label: "Proveedores", icon: icono(Truck), href: "/dashboard/admin/inventory/suppliers" },
					{ key: "mermas", label: "Mermas", icon: icono(PackageMinus), href: "/dashboard/admin/inventory?vista=mermas" },
				],
			},
			{ key: "personal", label: "Personal", icon: icono(Users), href: "/dashboard/admin/users" },
			{ key: "sitio", label: "Sitio web", icon: icono(Globe), href: "/dashboard/admin/sitio" },
		],
	},
	{
		label: "Finanzas",
		items: [
			{ key: "nomina", label: "Nómina", icon: icono(Banknote), href: "/dashboard/admin/payroll" },
			{ key: "caja", label: "Caja y propinas", icon: icono(HandCoins), href: "/dashboard/admin?panel=caja" },
			{ key: "facturas", label: "Facturas", icon: icono(FileText), href: "/dashboard/admin/finance/invoices" },
		],
	},
];
