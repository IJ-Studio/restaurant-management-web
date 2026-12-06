import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { CABECERA_CSP_INFORME, construirCsp, crearNonce } from "./config/seguridad/csp";
import { claveJwt } from "./lib/seguridad/secreto-jwt";
import { esApiPublica, esApiSoloAdmin } from "./config/seguridad/rutas-api-publicas";
import { ROLES } from "./config/roles.config";

// ─── Rutas públicas (no requieren autenticación) ───────────────────────────
const PUBLIC_ROUTES = ["/", "/login", "/register", "/reset", "/frm_reset"];

// ─── Rutas protegidas por rol ──────────────────────────────────────────────
const ROLE_ROUTES: Record<number, string[]> = {
  1: ["/dashboard/admin"], // admin
  2: ["/dashboard/cajero"], // cajero
  3: ["/dashboard/mesero"], // mesero
  4: ["/dashboard/cocina"], // cocina
  5: ["/dashboard/cliente"], // cliente
};

// ─── Rutas del dashboard que siempre requieren auth ───────────────────────
const DASHBOARD_PREFIX = "/dashboard";

async function getSessionFromRequest(request: NextRequest): Promise<{
  id: string;
  email: string;
  roleId: number;
  tokenId: string;
} | null> {
  // Intentar desde cookie primero, luego header Authorization
  const token =
    request.cookies.get("session")?.value ??
    request.headers.get("authorization")?.replace("Bearer ", "");

  if (!token) return null;
  // Sin JWT_SECRET no hay sesión válida (PLAN 2.9).
  const clave = claveJwt();
  if (!clave) return null;

  try {
    const { payload } = await jwtVerify(token, clave);
    return payload as {
      id: string;
      email: string;
      roleId: number;
      tokenId: string;
    };
  } catch {
    return null;
  }
}

/**
 * CSP con nonce por petición (PLAN 2.3, D-02), de momento **solo en modo informe**: aplicarla es
 * el paso 2.5, pendiente de la aprobación del usuario. El nonce viaja a la aplicación en la
 * cabecera de la petición `x-nonce` (lo lee `app/layout.tsx`), y la política también se copia en
 * la petición: Next la lee de ahí para poner el nonce a sus propios scripts.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const nonce = crearNonce();
  const politica = construirCsp({ nonce, desarrollo: process.env.NODE_ENV === "development", aplicada: false, enmarcable: request.nextUrl.pathname === "/" && request.nextUrl.searchParams.get("vista") === "previa" });
  const cabecerasPeticion = new Headers(request.headers);
  cabecerasPeticion.set("x-nonce", nonce);
  cabecerasPeticion.set(CABECERA_CSP_INFORME, politica);
  const respuesta = await decidir(request, () =>
    NextResponse.next({ request: { headers: cabecerasPeticion } }),
  );
  respuesta.headers.set(CABECERA_CSP_INFORME, politica);
  return respuesta;
}

/** Respuesta JSON genérica, sin caché, para la API (PLAN 2.10). */
function denegar(estado: 401 | 403): NextResponse {
  return NextResponse.json(
    { error: estado === 401 ? "No autorizado" : "Acceso denegado" },
    { status: estado, headers: { "Cache-Control": "no-store" } },
  );
}

/** Entrar y registrarse: con una sesión válida se redirige a su inicio. */
const PAGINAS_DE_ACCESO = ["/login", "/register"];

/** Inicio de cada rol: el personal, su panel; el comensal, el sitio. */
function inicioDe(roleId: number): string {
  return roleId === ROLES.CLIENTE ? "/" : (ROLE_ROUTES[roleId]?.[0] ?? "/");
}

/** Páginas del comensal que exigen sesión (PLAN 2.10). */
const PAGINAS_CON_SESION = ["/profile", "/menu/pedido", "/reservations/mias"];

/** Redirige a /login con la ruta de origen como callbackUrl: siempre una ruta interna relativa. */
function aLogin(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const loginUrl = new URL("/login", request.url);
  if (pathname.startsWith("/") && !pathname.startsWith("//") && !pathname.startsWith("/\\")) {
    loginUrl.searchParams.set("callbackUrl", pathname);
  }
  return NextResponse.redirect(loginUrl);
}

/** Control de acceso. `continuar` deja pasar la petición con las cabeceras del nonce. */
async function decidir(request: NextRequest, continuar: () => NextResponse): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // ── API: todo exige token salvo la lista pública documentada (PLAN 2.10) ─────
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (esApiPublica(pathname, request.method)) return continuar();
    const sesion = await getSessionFromRequest(request);
    if (!sesion) return denegar(401);
    if (esApiSoloAdmin(pathname) && sesion.roleId !== ROLES.ADMIN) return denegar(403);
    return continuar();
  }

  // ── Con sesión, entrar o registrarse no tiene sentido: cada quien a su sitio ──
  if (PAGINAS_DE_ACCESO.some((ruta) => pathname === ruta || pathname.startsWith(ruta + "/"))) {
    const sesion = await getSessionFromRequest(request);
    if (sesion) {
      const inicio = inicioDe(sesion.roleId);
      // Un enlace directo a su propio panel se respeta; cualquier otro destino, a su inicio.
      const pedido = request.nextUrl.searchParams.get("callbackUrl") ?? "";
      const destino = inicio !== "/" && (pedido === inicio || pedido.startsWith(inicio + "/")) ? pedido : inicio;
      return NextResponse.redirect(new URL(destino, request.url));
    }
    return continuar();
  }

  // ── Páginas del comensal con datos propios: exigen sesión (PLAN 2.10) ────────
  if (PAGINAS_CON_SESION.some((ruta) => pathname === ruta || pathname.startsWith(ruta + "/"))) {
    const sesion = await getSessionFromRequest(request);
    if (!sesion) return aLogin(request);
    // «Tu cuenta» y «Mis reservas» son del comensal: el personal tiene su panel.
    if ((pathname.startsWith("/profile") || pathname.startsWith("/reservations/mias")) && sesion.roleId !== ROLES.CLIENTE) return NextResponse.redirect(new URL(inicioDe(sesion.roleId), request.url));
    return continuar();
  }

  // Permitir rutas públicas directamente
  if (
    PUBLIC_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(route + "/"),
    )
  ) {
    return continuar();
  }

  // Rutas especiales — siempre accesibles
  if (
    pathname.startsWith("/maintenance") ||
    pathname.startsWith("/forbidden") ||
    pathname.startsWith("/unauthorized")
  ) {
    return continuar();
  }

  // Verificar si es una ruta del dashboard
  if (!pathname.startsWith(DASHBOARD_PREFIX)) {
    return continuar();
  }

  // ── Validar sesión ────────────────────────────────────────────────────────
  const session = await getSessionFromRequest(request);

  if (!session) {
    return aLogin(request);
  }

  const roleId = session.roleId;

  if (!roleId) {
    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  // ── Verificar acceso por rol ──────────────────────────────────────────────
  const allowedRoutes = ROLE_ROUTES[roleId] ?? [];
  const hasAccess = allowedRoutes.some((route) => pathname.startsWith(route));

  // El path /dashboard base redirige según rol (manejado en app/dashboard/page.tsx)
  if (pathname === DASHBOARD_PREFIX || pathname === DASHBOARD_PREFIX + "/") {
    return continuar();
  }

  if (!hasAccess) {
    return NextResponse.redirect(new URL("/forbidden", request.url));
  }

  return continuar();
}

export const config = {
  /*
   * Excluir:
   * - Archivos estáticos (_next/static, _next/image, favicon, assets)
   * - Rutas de API internas de Next.js
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|assets/|icons/|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
