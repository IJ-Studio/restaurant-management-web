import { test, expect } from "@playwright/test";
import { esReservaFinal, estadosSiguientes } from "@/lib/reservas/estados";

// Las mismas transiciones que acepta el API (G-02): la UI no ofrece lo que el servidor rechaza.
test.describe("estados de una reserva", () => {
	const ahora = new Date("2026-11-30T18:00:00Z");
	const despues = "2026-11-30T20:00:00Z";
	const antes = "2026-11-30T16:00:00Z";

	test("pendiente: confirmar o cancelar; «no llegó» solo si ya pasó la hora", () => {
		expect(estadosSiguientes("pendiente", despues, ahora)).toEqual(["confirmada", "cancelada"]);
		expect(estadosSiguientes("pendiente", antes, ahora)).toEqual(["confirmada", "cancelada", "no_show"]);
	});

	test("confirmada: completar, cancelar o «no llegó» (después de la hora)", () => {
		expect(estadosSiguientes("confirmada", antes, ahora)).toEqual(["completada", "no_show", "cancelada"]);
		expect(estadosSiguientes("confirmada", despues, ahora)).toEqual(["completada", "cancelada"]);
	});

	test("cancelada, completada y no_show son finales", () => {
		for (const e of ["cancelada", "completada", "no_show"]) {
			expect(esReservaFinal(e)).toBe(true);
			expect(estadosSiguientes(e, antes, ahora)).toEqual([]);
		}
		expect(esReservaFinal("pendiente")).toBe(false);
	});
});
