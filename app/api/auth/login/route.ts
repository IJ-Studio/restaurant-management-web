/**
 * app/api/auth/login/route.ts
 *
 * Proxy to backend login endpoint
 */

import { NextRequest, NextResponse } from "next/server";
import { registrarError } from "@/lib/registro/registrar-error";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:10000";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const response = await fetch(`${BACKEND_URL}/auth/sign-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      // Solo el estatus: el cuerpo de error puede traer datos de la cuenta (G-07).
      if (response.status >= 500) registrarError(new Error(`El API respondió ${response.status}`), "login: proxy");
      const proxy = NextResponse.json(errorData || { error: "Error en la autenticación" }, { status: response.status });
      // El 429 trae cuánto esperar: sin esta cabecera la pantalla no puede mostrar la cuenta atrás.
      const espera = response.headers.get("retry-after");
      if (espera) proxy.headers.set("retry-after", espera);
      return proxy;
    }

    const data = await response.json();

    // Si el backend retorna una cookie, pasarla al cliente
    if (response.headers.get("set-cookie")) {
      const setCookieHeader = response.headers.get("set-cookie");
      const proxyResponse = NextResponse.json(data, {
        status: response.status,
      });
      if (setCookieHeader) {
        proxyResponse.headers.set("set-cookie", setCookieHeader);
      }
      return proxyResponse;
    }

    return NextResponse.json(data, { status: response.status });
  } catch {
    registrarError(new Error("No se pudo contactar al API"), "login: proxy");
    return NextResponse.json(
      { error: "Error al procesar la solicitud" },
      { status: 500 },
    );
  }
}
