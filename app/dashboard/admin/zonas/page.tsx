import { redirect } from "next/navigation";

/** Las zonas viven ahora dentro de «Mesas y zonas»: la dirección anterior lleva ahí. */
export default function PaginaZonasAdmin(): never {
	redirect("/dashboard/admin/mesas");
}
