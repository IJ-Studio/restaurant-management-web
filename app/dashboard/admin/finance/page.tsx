import { redirect } from "next/navigation";

/** «Caja y propinas» tiene pantalla propia: la ruta antigua lleva a ella. */
export default function Pagina() {
	redirect("/dashboard/admin/caja");
}
