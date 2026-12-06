"use client";

import { useMemo, useState } from "react";
import { History, Package, Pencil, Plus, Trash2, Truck } from "lucide-react";
import { BloquePanel } from "@/components/paneles/BloquePanel";
import { PlantillaPanel } from "@/components/paneles/PlantillaPanel";
import { INDICADOR_PROTAGONISTA, REJILLA_INDICADORES } from "@/components/paneles/rejilla";
import { Aviso } from "@/components/ui/Aviso";
import { Boton } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Buscador } from "@/components/ui/Buscador";
import { Selector } from "@/components/ui/Campo";
import { useConfirmacion } from "@/components/ui/DialogoConfirmacion";
import { EstadoError } from "@/components/ui/EstadoError";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { Medidor } from "@/components/ui/graficas/Medidor";
import { Indicador } from "@/components/ui/Indicador";
import { EstadoSelector } from "@/components/ui/EstadoSelector";
import { Insignia, type TonoInsignia } from "@/components/ui/Insignia";
import { useNotificaciones } from "@/components/ui/Notificacion";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { BotonDesplegarTodo, ListaDesplegable, useDesplegables } from "@/components/ui/ListaDesplegable";
import { Contraetiqueta } from "@/components/marca/Contraetiqueta";
import { useInventory, type Product } from "@/hooks/useInventory";
import { contar } from "@/lib/formato/plural";
import { formatearImporte } from "@/lib/formato/precio";
import { registrarError } from "@/lib/registro/registrar-error";
import { categoriasConocidas, textoCategoria, DialogoAjuste, DialogoMovimientos, DialogoProducto } from "./DialogosInventario";
import { conteo, suma } from "@/lib/paneles/calculo";

/**
 * Inventario: productos y existencias (PLAN 5.7). Mismo hook, ahora contra el API (`/inventario/admin/*`, P8.2).
 * Cada operación espera la respuesta y avisa si falla (antes cerraba el modal sin saberlo), eliminar
 * pide confirmación (antes borraba al primer clic) y el nivel de existencias se dice con texto,
 * no solo con color. Sin emojis ni hex.
 */

type Nivel = "correcto" | "bajo" | "critico" | "exceso";
function nivel(p: Product): Nivel {
	if (p.stock <= 0) return "critico";
	if (p.stock < p.minStock) return p.stock < p.minStock * 0.5 ? "critico" : "bajo";
	// Máximo 0 = sin máximo definido: no hay exceso.
	if (p.maxStock > 0 && p.stock > p.maxStock) return "exceso";
	return "correcto";
}
const NIVELES: Record<Nivel, { texto: string; tono: TonoInsignia; relleno: string }> = {
	correcto: { texto: "Correcto", tono: "exito", relleno: "fill-exito" },
	bajo: { texto: "Bajo", tono: "aviso", relleno: "fill-aviso" },
	critico: { texto: "Crítico", tono: "error", relleno: "fill-error" },
	exceso: { texto: "Exceso", tono: "info", relleno: "fill-info" },
};

const importe = (n: number) => formatearImporte(n) ?? "—";
const entero = new Intl.NumberFormat("es-MX");
const cantidad = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 });

const ESTADOS_FILTRO = [
	{ valor: "todos", texto: "Todos" },
	{ valor: "activos", texto: "Activos" },
	{ valor: "inactivos", texto: "Inactivos" },
	{ valor: "bajos", texto: "Bajos o críticos" },
];

export function Inventario() {
	const { products: productos, suppliers: proveedores, mermas, loading, error, saveProduct, deleteProduct, adjustStock, recargar } = useInventory();
	const [busqueda, setBusqueda] = useState("");
	const [categoria, setCategoria] = useState("todas");
	const [estado, setEstado] = useState("activos");
	const { notificar } = useNotificaciones();
	const { confirmar, dialogo } = useConfirmacion();

	/** Ejecuta una operación del hook, avisa del resultado y dice si salió bien. */
	async function operar(accion: () => Promise<unknown>, exito: string, fallo: string, contexto: string) {
		try {
			await accion();
			notificar({ tono: "exito", titulo: exito });
			return true;
		} catch (e) {
			registrarError(e, `inventario: ${contexto}`);
			notificar({ tono: "error", titulo: fallo, descripcion: "Vuelve a intentarlo en un momento." });
			return false;
		}
	}

	async function eliminar(p: Product) {
		const ok = await confirmar({
			titulo: `¿Eliminar ${p.name} del inventario?`,
			descripcion: "Se borra el producto con sus existencias. No se puede deshacer.",
			textoConfirmar: "Eliminar producto",
			destructiva: true,
		});
		if (ok) await operar(() => deleteProduct(p.id), `${p.name} eliminado`, "No se pudo eliminar el producto", "eliminar");
	}

	const criticos = productos.filter((p) => nivel(p) === "critico").length;
	const bajos = productos.filter((p) => nivel(p) === "bajo").length;
	const valor = productos.reduce((a, p) => a + p.stock * p.costPerUnit, 0);
	const perdida = mermas.reduce((a, m) => a + m.cost, 0);

	const filtrados = useMemo(() => {
		const q = busqueda.trim().toLowerCase();
		return productos.filter((p) => {
			if (q && ![p.name, p.sku, p.supplier].join(" ").toLowerCase().includes(q)) return false;
			if (categoria !== "todas" && p.category !== categoria) return false;
			if (estado === "activos") return p.active;
			if (estado === "inactivos") return !p.active;
			if (estado === "bajos") return nivel(p) === "bajo" || nivel(p) === "critico";
			return true;
		});
	}, [productos, busqueda, categoria, estado]);

	/** Cerrado: nombre y estatus (nivel de existencias; «Inactivo» si está dado de baja). */
	const resumenProducto = (p: Product) => (
		<>
			<span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{p.name}</span>
			<span className="flex flex-wrap items-center gap-2">
				<Insignia tono={NIVELES[nivel(p)].tono}>{NIVELES[nivel(p)].texto}</Insignia>
				{!p.active && <Insignia tono="neutro">Inactivo</Insignia>}
			</span>
		</>
	);

	/** Abierto: el resto de los datos del producto. */
	const detalleProducto = (p: Product) => (
		<>
			<Contraetiqueta
				sinFileteFinal
				columnas={2}
				pares={[
					...(p.sku ? [{ rotulo: "SKU", valor: p.sku }] : []),
					{ rotulo: "Categoría", valor: textoCategoria(p.category), tipo: "texto" as const },
					{ rotulo: "Existencias", valor: `${cantidad.format(p.stock)} ${p.unit}` },
					{ rotulo: "Mínimo y máximo", valor: `${cantidad.format(p.minStock)} · ${cantidad.format(p.maxStock)}` },
					{ rotulo: "Costo", valor: `${importe(p.costPerUnit)} / ${p.unit}` },
					{ rotulo: "Proveedor", valor: p.supplier || "—", tipo: "texto" as const },
				]}
			/>
			<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
				<Medidor valor={p.stock} maximo={p.maxStock} relleno={NIVELES[nivel(p)].relleno} />
				<EstadoSelector
					valor={p.active ? "activo" : "inactivo"}
					opciones={["activo", "inactivo"]}
					objeto={`el producto ${p.name}`}
					alCambiar={() => operar(() => saveProduct({ ...p, active: !p.active }), p.active ? "Producto desactivado" : "Producto activado", "No se pudo cambiar el estado", "estado")}
				/>
			</div>
		</>
	);

	const clavesVisibles = useMemo(() => filtrados.map((p) => p.id), [filtrados]);
	const { abiertos, alternar, todosAbiertos, alternarTodos } = useDesplegables(clavesVisibles);

	const errorCarga = error ? <EstadoError titulo="No pudimos traer el inventario" descripcion="Vuelve a intentarlo en un momento." alReintentar={recargar} /> : undefined;
	const indicador = { estado: loading ? ("cargando" as const) : error ? ("error" as const) : ("listo" as const), alReintentar: recargar };

	const filtrosProductos = (
		<div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
			<Buscador etiqueta="Buscar por nombre, SKU o proveedor" valor={busqueda} alCambiar={setBusqueda} marcador="Nombre, SKU o proveedor" />
			<Selector etiqueta="Categoría" opciones={[{ valor: "todas", texto: "Todas" }, ...categoriasConocidas(productos.map((p) => p.category))]} value={categoria} onChange={(e) => setCategoria(e.target.value)} />
			<Selector etiqueta="Mostrar" opciones={ESTADOS_FILTRO} value={estado} onChange={(e) => setEstado(e.target.value)} />
		</div>
	);

	const vistaProductos = (
		<BloquePanel
			titulo="Productos"
			acciones={filtrados.length > 0 && !loading && !error ? <BotonDesplegarTodo todosAbiertos={todosAbiertos} alternarTodos={alternarTodos} /> : undefined}
		>
			{error ? (
				errorCarga
			) : loading ? (
				<div className="flex flex-col gap-2" aria-busy="true">
					<span className="solo-lectores">Cargando…</span>
					{[0, 1, 2].map((i) => (
						<Esqueleto key={i} sobre="superficie" className="h-11 w-full" />
					))}
				</div>
			) : filtrados.length === 0 ? (
				<EstadoVacio icono={<Package />} titulo="No hay productos con esos datos" descripcion="Prueba con otra búsqueda o quita los filtros." />
			) : (
				<ListaDesplegable
					leyenda="Productos del inventario"
					items={filtrados}
					claveItem={(p) => p.id}
					resumen={resumenProducto}
					detalle={detalleProducto}
					abiertos={abiertos}
					alAlternar={alternar}
					acciones={(p) => (
						<>
							<DialogoAjuste
								producto={p}
								alGuardar={(id, existencias, motivo) => operar(() => adjustStock(id, existencias, motivo), "Existencias ajustadas", "No se pudo ajustar", "ajustar")}
								disparador={
									<Boton variante="secundario" tamano="compacto" aria-label={`Ajustar existencias de ${p.name}`}>
										Ajustar existencias
									</Boton>
								}
							/>
							<DialogoMovimientos
								producto={p}
								disparador={
									<Boton variante="secundario" tamano="compacto" soloIcono icono={<History />}>
										{`Movimientos de ${p.name}`}
									</Boton>
								}
							/>
							<DialogoProducto
								categorias={productos.map((x) => x.category)}
								proveedores={proveedores.filter((s) => s.active).map((s) => s.name)}
								producto={p}
								alGuardar={(datos) => operar(() => saveProduct(datos), "Producto guardado", "No se pudo guardar el producto", "guardar")}
								disparador={
									<Boton variante="secundario" tamano="compacto" soloIcono icono={<Pencil />}>
										{`Editar ${p.name}`}
									</Boton>
								}
							/>
							<Boton variante="secundario" tamano="compacto" soloIcono icono={<Trash2 />} onClick={() => eliminar(p)}>
								{`Eliminar ${p.name}`}
							</Boton>
						</>
					)}
				/>
			)}
		</BloquePanel>
	);

	return (
		<PlantillaPanel
				titulo="Productos y existencias"
				descripcion="Lo que hay en almacén y su nivel. Las mermas tienen su propia pantalla."
				barra={filtrosProductos}
				acciones={
					<>
						<BotonEnlace href="/dashboard/admin/inventory/suppliers" variante="secundario" icono={<Truck />}>
							Proveedores
						</BotonEnlace>
						<DialogoProducto
							categorias={productos.map((x) => x.category)}
							proveedores={proveedores.filter((s) => s.active).map((s) => s.name)}
							alGuardar={(datos) => operar(() => saveProduct(datos), "Producto añadido", "No se pudo añadir el producto", "añadir")}
							disparador={<Boton icono={<Plus />}>Producto nuevo</Boton>}
						/>
					</>
				}
		>

			<div className={REJILLA_INDICADORES}>
				<Indicador {...indicador} rotulo="Valor en almacén" calculo={suma("valor en almacén = suma de existencias × costo de cada producto", productos, (p) => `${p.name} (${p.stock} × ${p.costPerUnit})`, (p) => p.stock * p.costPerUnit)} valorCalculo={valor} valor={importe(valor)} detalle="Existencias por su costo" className={INDICADOR_PROTAGONISTA} />
				<Indicador {...indicador} rotulo="Productos" calculo={conteo("productos = todos los productos del inventario", productos, (p) => p.name, (p) => (p.active ? "activo" : "inactivo"))} valorCalculo={productos.length} valor={entero.format(productos.length)} detalle={`${entero.format(productos.filter((p) => p.active).length)} activos`} />
				<Indicador {...indicador} rotulo="En nivel crítico" calculo={conteo("en nivel crítico = productos cuyo nivel es crítico", productos.filter((p) => nivel(p) === "critico"), (p) => p.name, (p) => `${p.stock} de mínimo ${p.minStock}`)} valorCalculo={criticos} valor={entero.format(criticos)} detalle={`${entero.format(bajos)} en nivel bajo`} />
				<Indicador {...indicador} rotulo="Pérdida por mermas" calculo={suma("pérdida = suma del costo de cada merma registrada", mermas, (m) => `${m.productName} · ${m.date}`, (m) => Number(m.cost))} valorCalculo={perdida} valor={importe(perdida)} detalle={contar(mermas.length, "registro")} />
			</div>

			{!loading && !error && criticos + bajos > 0 && (
				<Aviso
					tono={criticos > 0 ? "error" : "aviso"}
					rol={null}
					titulo={criticos > 0 ? `${criticos} ${criticos === 1 ? "producto está" : "productos están"} en nivel crítico.` : `${bajos} ${bajos === 1 ? "producto está" : "productos están"} en nivel bajo.`}
					accion={
						<div className="flex flex-wrap gap-2">
							<Boton variante="secundario" tamano="compacto" onClick={() => setEstado("bajos")}>
								Ver solo esos
							</Boton>
							<BotonEnlace href="/dashboard/admin/inventory/suppliers" variante="fantasma" tamano="compacto">
								Ver proveedores
							</BotonEnlace>
						</div>
					}
				>
					{criticos > 0 && bajos > 0 ? `Y ${bajos} en nivel bajo. Conviene reabastecer.` : "Conviene reabastecer."}
				</Aviso>
			)}

			{vistaProductos}
			{dialogo}
		</PlantillaPanel>
	);
}
