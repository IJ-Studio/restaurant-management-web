"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { Boton } from "@/components/ui/Boton";
import { Campo } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { useConfirmacion } from "@/components/ui/DialogoConfirmacion";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoSelector } from "@/components/ui/EstadoSelector";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Interruptor } from "@/components/ui/Interruptor";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { Tabla, type ColumnaTabla } from "@/components/ui/Tabla";
import { api, APIError } from "@/lib/api";
import { primeraMayuscula } from "@/lib/formato/caja";
import { registrarError } from "@/lib/registro/registrar-error";

/**
 * Zonas del salón: `GET/POST /mesas/admin/areas` y `PATCH/DELETE /mesas/admin/areas/:id`. La baja
 * la decide el API: si la zona tiene mesas la desactiva; si no, la borra (queda archivada).
 */

interface Zona {
	id: number;
	nombre: string;
	descripcion: string | null;
	piso: number | null;
	activa: boolean | null;
	mesas: number;
}
type DatosZona = Pick<Zona, "nombre" | "descripcion"> & { piso: number };

const mensaje = (e: unknown) => (e instanceof APIError && e.statusCode < 500 ? e.message : "Vuelve a intentarlo en un momento.");

function DialogoZona({ zona, disparador, alGuardar }: { zona?: Zona; disparador: ReactNode; alGuardar: (d: DatosZona) => Promise<boolean> }) {
	const inicial = () => ({ nombre: zona?.nombre ?? "", descripcion: zona?.descripcion ?? "", piso: String(zona?.piso ?? 1) });
	const [abierto, setAbierto] = useState(false);
	const [f, setF] = useState(inicial);
	const [errores, setErrores] = useState<Record<string, string>>({});
	const [guardando, setGuardando] = useState(false);
	const id = zona ? `zona-${zona.id}` : "zona-nueva";

	async function guardar() {
		const piso = Number(f.piso);
		const e: Record<string, string> = {};
		if (!f.nombre.trim()) e.nombre = "Escribe el nombre de la zona.";
		if (!Number.isInteger(piso) || piso < 0 || piso > 20) e.piso = "Escribe un número de 0 a 20.";
		setErrores(e);
		if (Object.keys(e).length) return;
		setGuardando(true);
		const ok = await alGuardar({ nombre: f.nombre.trim(), descripcion: f.descripcion.trim() || null, piso });
		setGuardando(false);
		if (ok) setAbierto(false);
	}

	return (
		<Dialogo
			abierto={abierto}
			alCambiarAbierto={(a) => {
				setAbierto(a);
				if (a) setF(inicial());
				else setErrores({});
			}}
			cerrable={!guardando}
			disparador={disparador}
			titulo={zona ? `Editar la zona ${zona.nombre}` : "Zona nueva"}
			pie={
				<>
					<Boton variante="secundario" deshabilitado={guardando} onClick={() => setAbierto(false)}>
						Cancelar
					</Boton>
					<Boton type="submit" form={id} cargando={guardando} textoCargando="Guardando…">
						{zona ? "Guardar cambios" : "Añadir zona"}
					</Boton>
				</>
			}
		>
			<form
				id={id}
				noValidate
				className="flex flex-col gap-(--espacio-md)"
				onSubmit={(ev) => {
					ev.preventDefault();
					void guardar();
				}}
			>
				<Campo etiqueta="Nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} error={errores.nombre} maxLength={100} autoComplete="off" />
				<Campo etiqueta="Piso" type="number" inputMode="numeric" min={0} max={20} step={1} value={f.piso} onChange={(e) => setF({ ...f, piso: e.target.value })} error={errores.piso} />
				<Campo etiqueta="Descripción" opcional value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} maxLength={300} autoComplete="off" />
			</form>
		</Dialogo>
	);
}

export function ZonasAdmin() {
	const [zonas, setZonas] = useState<Zona[]>([]);
	const [soloActivas, setSoloActivas] = useState(true);
	const [estado, setEstado] = useState<"cargando" | "error" | "listo">("cargando");
	const { notificar } = useNotificaciones();
	const { confirmar, dialogo } = useConfirmacion();

	const cargar = useCallback(async () => {
		setEstado("cargando");
		try {
			const z = await api.get<Zona[]>("/mesas/admin/areas");
			setZonas(z.map((x) => ({ ...x, nombre: primeraMayuscula(x.nombre), descripcion: x.descripcion ? primeraMayuscula(x.descripcion) : null })));
			setEstado("listo");
		} catch (e) {
			registrarError(e, "zonas admin: cargar");
			setEstado("error");
		}
	}, []);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
		void cargar();
	}, [cargar]);

	async function guardar(d: DatosZona, zona?: Zona) {
		try {
			if (zona) await api.patch(`/mesas/admin/areas/${zona.id}`, d);
			else await api.post("/mesas/admin/areas", d);
			notificar({ tono: "exito", titulo: zona ? "Zona guardada" : "Zona añadida", descripcion: d.nombre });
			await cargar();
			return true;
		} catch (e) {
			registrarError(e, "zonas admin: guardar");
			notificar({ tono: "error", titulo: "No se pudo guardar la zona", descripcion: mensaje(e) });
			return false;
		}
	}

	async function alternar(z: Zona) {
		try {
			await api.patch(`/mesas/admin/areas/${z.id}`, { activa: !z.activa });
			notificar({ tono: "exito", titulo: z.activa ? `Zona ${z.nombre} desactivada` : `Zona ${z.nombre} activada` });
			await cargar();
		} catch (e) {
			registrarError(e, "zonas admin: activar");
			notificar({ tono: "error", titulo: "No se pudo cambiar el estado", descripcion: mensaje(e) });
		}
	}

	async function eliminar(z: Zona) {
		const conserva = z.mesas > 0;
		const ok = await confirmar({
			titulo: `¿Dar de baja la zona ${z.nombre}?`,
			descripcion: conserva ? "Tiene mesas asignadas: se desactivará y las mesas la conservan." : "No tiene mesas: se borrará (queda archivada).",
			textoConfirmar: conserva ? "Desactivar zona" : "Eliminar zona",
			destructiva: true,
		});
		if (!ok) return;
		try {
			const r = await api.delete<{ resultado: string; message: string }>(`/mesas/admin/areas/${z.id}`);
			notificar({ tono: "exito", titulo: r.resultado === "eliminada" ? `Zona ${z.nombre} eliminada` : `Zona ${z.nombre} desactivada`, descripcion: r.message });
			await cargar();
		} catch (e) {
			registrarError(e, "zonas admin: eliminar");
			notificar({ tono: "error", titulo: "No se pudo dar de baja la zona", descripcion: mensaje(e) });
		}
	}

	const columnas: ColumnaTabla<Zona>[] = [
		{
			clave: "zona",
			titulo: "Zona",
			principal: true,
			celda: (z) => (
				<span className="flex flex-col gap-0.5">
					<span>{z.nombre}</span>
					{z.descripcion && <span className="text-(length:--texto-pequeno) font-normal text-texto-secundario">{z.descripcion}</span>}
				</span>
			),
		},
		{ clave: "piso", titulo: "Piso", numerica: true, celda: (z) => <span className="cifras-consola">{z.piso ?? "—"}</span> },
		{ clave: "mesas", titulo: "Mesas", numerica: true, celda: (z) => <span className="cifras-consola">{z.mesas}</span> },
		{
			clave: "estado",
			titulo: "Estado",
			celda: (z) => <EstadoSelector valor={z.activa ? "activo" : "inactivo"} opciones={["activo", "inactivo"]} objeto={`la zona ${z.nombre}`} alCambiar={() => alternar(z)} />,
		},
	];

	return (
		<PlantillaPanel
			titulo="Zonas"
			descripcion="Las zonas del salón donde se agrupan las mesas. Las que tienen mesas se desactivan en lugar de borrarse."
			barra={<Interruptor etiqueta="Solo activos" activo={soloActivas} alCambiar={setSoloActivas} />}
			acciones={<DialogoZona alGuardar={(d) => guardar(d)} disparador={<Boton icono={<Plus />}>Zona nueva</Boton>} />}
		>
			<BloquePanel titulo="Zonas">
				<Tabla
					leyenda="Zonas"
					tablaDesde="contenedor"
					columnas={columnas}
					filas={soloActivas ? zonas.filter((z) => z.activa) : zonas}
					claveFila={(z) => z.id}
					estado={estado === "cargando" ? "cargando" : "listo"}
					error={estado === "error" ? <EstadoError titulo="No pudimos traer las zonas" descripcion="Vuelve a intentarlo en un momento." alReintentar={cargar} /> : undefined}
					tituloAcciones="Acciones"
					acciones={(z) => (
						<>
							<DialogoZona
								zona={z}
								alGuardar={(d) => guardar(d, z)}
								disparador={
									<Boton variante="secundario" tamano="compacto" soloIcono icono={<Pencil />}>
										{`Editar la zona ${z.nombre}`}
									</Boton>
								}
							/>
							<Boton variante="secundario" tamano="compacto" soloIcono icono={<Trash2 />} onClick={() => eliminar(z)}>
								{`Dar de baja la zona ${z.nombre}`}
							</Boton>
						</>
					)}
					vacio={<EstadoVacio icono={<LayoutGrid />} titulo="Todavía no hay zonas" descripcion="Añade la primera para agrupar las mesas." />}
				/>
			</BloquePanel>
			{dialogo}
		</PlantillaPanel>
	);
}
