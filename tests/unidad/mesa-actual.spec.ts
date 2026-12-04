import { test, expect } from "@playwright/test";
import { mesaPorId } from "../../lib/mesa/mesa-actual";

// QR de la mesa: el id que trae se traduce a la mesa activa (el API pide pedidos por número).
const responde = (cuerpo: unknown, ok = true) => (async () => ({ ok, json: async () => cuerpo })) as unknown as typeof fetch;
const MESAS = [
	{ id: 12, numero: "4", activa: true },
	{ id: 13, numero: "5", activa: false },
];

test("el id de una mesa activa da su número; inactiva, inexistente o inválido, nada", async () => {
	expect(await mesaPorId(12, responde(MESAS))).toEqual({ id: 12, numero: "4" });
	expect(await mesaPorId(13, responde(MESAS))).toBeNull();
	expect(await mesaPorId(99, responde(MESAS))).toBeNull();
	expect(await mesaPorId(Number.NaN, responde(MESAS))).toBeNull();
	expect(await mesaPorId(0, responde(MESAS))).toBeNull();
});

test("sin conexión o con error del API, nada (la carta lo avisa)", async () => {
	expect(await mesaPorId(12, responde([], false))).toBeNull();
	expect(await mesaPorId(12, (async () => Promise.reject(new Error("sin red"))) as unknown as typeof fetch)).toBeNull();
});
