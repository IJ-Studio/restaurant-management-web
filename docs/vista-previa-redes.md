# Vista previa al compartir el enlace (WhatsApp, Facebook, X)

- **Imagen:** `app/opengraph-image.jpg` y su copia `app/twitter-image.jpg` (1200 × 630, JPEG sRGB, ≤ 300 KB); texto alternativo en `app/opengraph-image.alt.txt` y `app/twitter-image.alt.txt`. Next las enlaza solas por convención de archivos.
- **Título, descripción y dominio:** `seo` y `siteUrl` de `config/restaurant.config.ts`; los metadatos están en `app/layout.tsx` (`metadataBase`, `openGraph`, `twitter`). Una página que defina su propio `openGraph` reemplaza entero el del layout.
- **Acceso y paneles** (`app/(auth)`, `app/dashboard`) no heredan la tarjeta (`openGraph: null`, `twitter: null`).
- **Regenerar la imagen:** `node tools/og/generar.mjs` (plantilla en `tools/og/plantilla.html`; usa la foto de portada de la configuración y el logo de `components/marca/trazados.ts`). Necesita Chromium de Playwright: `pnpm exec playwright install chromium`.
- **Prueba:** `tests/e2e/vista-previa-redes.spec.ts` (metadatos del HTML de `/`, imagen 200, `image/jpeg`, 1200 × 630, ≤ 300 KB).
- **Facebook / Instagram (mensaje directo):** tras desplegar, abrir el Depurador de uso compartido de Facebook (developers.facebook.com/tools/debug), pegar la URL y pulsar «Volver a extraer».
- **WhatsApp** guarda la vista previa en caché: la primera vez tras un cambio, compartir la URL con `?v=2` al final (subir el número en cada cambio posterior).
- **X** se refresca solo pasado un tiempo; no hace falta nada.
