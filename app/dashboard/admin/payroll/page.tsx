import { redirect } from "next/navigation";

/** «Nómina» es una pestaña de Usuarios: la ruta antigua lleva a ella. */
export default function Pagina() {
	redirect("/dashboard/admin/users?vista=nomina");
}
