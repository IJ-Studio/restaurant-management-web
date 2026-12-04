import { esSesionCaducada, trasSesionCaducada } from "@/lib/sesion/sesion-caducada";

// Sin respaldo a localhost: el build exige la variable (PLAN 2.16).
const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | undefined>;
}

export class APIError extends Error {
  statusCode: number;
  error: string;
  /** Mensajes por campo de la validación del API (`details`), si los hay. */
  details: string[];
  /** Segundos que pide esperar un 429 (`Retry-After`), si los dijo. */
  esperarSeg?: number;

  constructor(message: string, statusCode: number, error: string, details: string[] = [], esperarSeg?: number) {
    super(message);
    this.name = "APIError";
    this.statusCode = statusCode;
    this.error = error;
    this.details = details;
    this.esperarSeg = esperarSeg;
  }
}

export async function apiFetch<T>(endpoint: string, options: RequestOptions = {}, reintento = true): Promise<T> {
  const { params, headers, ...restOptions } = options;

  let url = `${BASE_URL}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        searchParams.append(key, String(val));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const defaultHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // Inject token if client-side
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("authToken");
    if (token) {
      defaultHeaders["Authorization"] = `Bearer ${token}`;
    }
  }

  const mergedHeaders = {
    ...defaultHeaders,
    ...headers,
  };

  const response = await fetch(url, { cache: "no-store",
    ...restOptions,
    headers: mergedHeaders,
  });

  if (!response.ok) {
    // El token de acceso dura una hora: se renueva y se repite una vez.
    if (reintento && esSesionCaducada(response.status, endpoint, "Authorization" in mergedHeaders) && (await trasSesionCaducada()))
      return apiFetch<T>(endpoint, options, false);
    let errorData: { message?: string; statusCode?: number; error?: string; details?: unknown } = {};
    try {
      errorData = await response.json();
    } catch {
      // Respuesta sin JSON: se usan el código y el texto del estado.
    }

    const message = errorData.message || "Ocurrió un error inesperado";
    const statusCode = errorData.statusCode || response.status;
    const error = errorData.error || response.statusText;

    const details = Array.isArray(errorData.details) ? errorData.details.filter((d): d is string => typeof d === "string") : [];

    const espera = Number(response.headers.get("retry-after"));
    throw new APIError(message, statusCode, error, details, Number.isFinite(espera) && espera > 0 ? espera : undefined);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

export const api = {
  get: <T>(endpoint: string, options?: RequestOptions) =>
    apiFetch<T>(endpoint, { ...options, method: "GET" }),
  post: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    }),
  put: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(endpoint: string, options?: RequestOptions) =>
    apiFetch<T>(endpoint, { ...options, method: "DELETE" }),
};

/** Textos por tipo de fallo, iguales en toda la web. */
export const MENSAJES_ERROR = {
	sesion: "Tu sesión caducó. Inicia sesión de nuevo y vuelve a intentarlo.",
	permiso: "Tu cuenta no tiene permiso para hacer esto.",
	limite: "Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.",
	red: "No hay conexión con el restaurante. Revisa tu internet e inténtalo de nuevo.",
} as const;

/**
 * Mensaje para la persona según el tipo de error: validación, conflicto o regla de negocio (4xx) con
 * el texto del API, que ya dice qué corregir; sesión, permiso, límite y red con su texto; un fallo
 * del servidor o desconocido, con `generico`.
 */
export function mensajeDeError(error: unknown, generico: string): string {
	if (error instanceof APIError) {
		if (error.statusCode === 401) return MENSAJES_ERROR.sesion;
		if (error.statusCode === 403) return MENSAJES_ERROR.permiso;
		if (error.statusCode === 429)
			return error.esperarSeg ? `Demasiados intentos seguidos. Espera ${error.esperarSeg} segundos y vuelve a intentarlo.` : MENSAJES_ERROR.limite;
		if (error.statusCode >= 400 && error.statusCode < 500) {
			// «Datos inválidos.» sola no dice qué corregir: se muestra el primer motivo.
			return error.details[0] && error.message === "Datos inválidos." ? error.details[0] : error.message || generico;
		}
		return generico;
	}
	// fetch rechaza con TypeError cuando no hay red o el servidor no responde.
	if (error instanceof TypeError) return MENSAJES_ERROR.red;
	return generico;
}
