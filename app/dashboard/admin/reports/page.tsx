import { redirect } from "next/navigation";

/** «Reportes» está oculto: la ruta lleva al Inicio. */
export default function Pagina() {
	redirect("/dashboard/admin");
}
