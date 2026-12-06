import { redirect } from "next/navigation";

/** Personal y nómina son una sola pantalla: la ruta antigua lleva a ella. */
export default function PaginaUsuarios() {
	redirect("/dashboard/admin/payroll");
}
