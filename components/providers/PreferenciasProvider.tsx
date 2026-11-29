"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  CONSULTA_OSCURO,
  PREFERENCIAS_POR_DEFECTO,
  aplicarPreferencias,
  guardarPreferencias,
  leerPreferencias,
  validarPreferencias,
  type Preferencias,
} from "@/lib/preferencias/preferencias";

interface ContextoPreferencias {
  preferencias: Preferencias;
  actualizar: (cambios: Partial<Omit<Preferencias, "v">>) => void;
}

// El contexto solo lleva `actualizar`, que no cambia nunca. Las preferencias se leen con
// `useSyncExternalStore` en cada consumidor: si el valor del contexto cambiara al hidratar, React
// tendría que pintar en el cliente todo segmento aún en streaming bajo la raíz (el panel entero,
// por `app/loading.tsx`) y convivirían dos copias del marco del panel hasta que llega su HTML.
const Contexto = createContext<ContextoPreferencias["actualizar"] | null>(null);

// Almacén mínimo: una sola fuente en memoria, sincronizada con localStorage y con
// otras pestañas mediante el evento "storage".
let actual: Preferencias | null = null;
const oyentes = new Set<() => void>();

function instantanea(): Preferencias {
  if (!actual) actual = leerPreferencias();
  return actual;
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

// Una sola escucha por pestaña, la del provider (montado en todas las páginas): el tema cambiado en
// otra pestaña se aplica aunque la página no tenga ningún consumidor de las preferencias.
function alCambiarOtraPestana(e: StorageEvent) {
  if (e.key !== null && e.key !== "elquijote:preferencias") return;
  actual = leerPreferencias();
  aplicarPreferencias(actual);
  oyentes.forEach((o) => o());
}

// Con «Según el sistema», si el dispositivo cambia de claro a oscuro (o al revés), la página lo sigue.
function alCambiarSistema() {
  if (instantanea().tema !== "sistema") return;
  // Objeto nuevo: quien vuelve a leer los colores al cambiar el tema (p. ej. el pago) se entera.
  actual = { ...instantanea() };
  aplicarPreferencias(actual);
  oyentes.forEach((o) => o());
}

const instantaneaServidor = () => PREFERENCIAS_POR_DEFECTO;

export function PreferenciasProvider({ children }: { children: React.ReactNode }) {
  // Al montar: completa la migración de la clave antigua y ajusta theme-color.
  useEffect(() => {
    guardarPreferencias(instantanea());
    aplicarPreferencias(instantanea());
    window.addEventListener("storage", alCambiarOtraPestana);
    const sistema = window.matchMedia?.(CONSULTA_OSCURO);
    sistema?.addEventListener("change", alCambiarSistema);
    return () => {
      window.removeEventListener("storage", alCambiarOtraPestana);
      sistema?.removeEventListener("change", alCambiarSistema);
    };
  }, []);

  const actualizar = useCallback((cambios: Partial<Omit<Preferencias, "v">>) => {
    actual = validarPreferencias({ ...instantanea(), ...cambios });
    guardarPreferencias(actual);
    aplicarPreferencias(actual);
    oyentes.forEach((o) => o());
  }, []);

  return <Contexto.Provider value={actualizar}>{children}</Contexto.Provider>;
}

export function usePreferencias(): ContextoPreferencias {
  const actualizar = useContext(Contexto);
  if (!actualizar) throw new Error("usePreferencias debe usarse dentro de PreferenciasProvider");
  const preferencias = useSyncExternalStore(suscribir, instantanea, instantaneaServidor);
  return useMemo(() => ({ preferencias, actualizar }), [preferencias, actualizar]);
}
