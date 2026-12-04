"""Genera los iconos de la web a partir del icono de la app móvil (assets/icon.png, 1024 px).

Uso (desde la raíz del repo):  python3 tools/iconos/generar-iconos.py
Requiere Pillow. Escribe en public/icons/, public/favicon.ico.

El molino se extrae como máscara (el icono original es crema #EFE7DA sobre #14100C) y se
recompone sobre cada fondo. Variantes:
  oscuro  fondo #14100C, molino crema (el icono de la móvil)  -> para el tema oscuro del navegador
  claro   fondo #F4EEE3, molino #14100C                       -> para el tema claro del navegador
Las pastillas (favicons e iconos «any») llevan las esquinas transparentes: sin fondo blanco.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

RAIZ = Path(__file__).resolve().parents[2]
FUENTE = Path(__file__).with_name("fuente-icon-movil.png")
OSCURO = {"fondo": (20, 16, 12), "molino": (239, 231, 218)}
CLARO = {"fondo": (244, 238, 227), "molino": (20, 16, 12)}
RADIO = 0.22  # radio de las esquinas, como fracción del lado

def _mascara():
    a = np.asarray(Image.open(FUENTE).convert("RGB"), dtype=np.float64)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    fondo = 0.299 * 20 + 0.587 * 16 + 0.114 * 12
    molino = 0.299 * 239 + 0.587 * 231 + 0.114 * 218
    alfa = np.clip((lum - fondo) / (molino - fondo), 0, 1)
    img = Image.fromarray((alfa * 255).astype(np.uint8), "L")
    return img.crop(img.getbbox())  # solo el molino, sin margen

MOLINO = _mascara()

def icono(lado, tema, forma="pastilla", altura=0.80):
    """forma: 'pastilla' (esquinas transparentes) | 'cuadrado' (a sangre, sin transparencia).
    altura: alto del molino como fracción del lado."""
    ss = 4 if lado < 256 else 2  # supersampling para bordes limpios
    L = lado * ss
    h = round(L * altura)
    w = round(MOLINO.width * h / MOLINO.height)
    molino = MOLINO.resize((w, h), Image.LANCZOS)
    lienzo = Image.new("RGBA", (L, L), (*tema["fondo"], 255))
    color = Image.new("RGBA", (w, h), (*tema["molino"], 255))
    lienzo.paste(color, ((L - w) // 2, (L - h) // 2), molino)
    if forma == "pastilla":
        m = Image.new("L", (L, L), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, L - 1, L - 1), radius=round(L * RADIO), fill=255)
        lienzo.putalpha(m)
    else:
        lienzo = lienzo.convert("RGB").convert("RGBA")
    return lienzo.resize((lado, lado), Image.LANCZOS)

def guardar(img, ruta, rgb=False):
    ruta = RAIZ / ruta
    ruta.parent.mkdir(parents=True, exist_ok=True)
    (img.convert("RGB") if rgb else img).save(ruta, optimize=True)
    print(ruta.relative_to(RAIZ), img.size)

# Pestaña del navegador (se enlazan con prefers-color-scheme en app/layout.tsx)
for nombre, tema in (("oscuro", OSCURO), ("claro", CLARO)):
    guardar(icono(32, tema, altura=0.86), f"public/icons/favicon-{nombre}-32.png")
    guardar(icono(192, tema), f"public/icons/favicon-{nombre}-192.png")

# Manifiesto (instalación como app) y pantalla sin conexión
guardar(icono(192, OSCURO), "public/icons/icon-192.png")
guardar(icono(512, OSCURO), "public/icons/icon-512.png")
guardar(icono(512, OSCURO, "cuadrado", altura=0.64), "public/icons/icon-maskable-512.png", rgb=True)  # zona segura del 80 %

# iOS aplica su propia máscara: a sangre y sin transparencia
guardar(icono(180, OSCURO, "cuadrado", altura=0.72), "public/icons/apple-touch-icon.png", rgb=True)

# /favicon.ico de reserva (rastreadores y navegadores sin <link>), versión oscura
ico = icono(256, OSCURO, altura=0.86)
(RAIZ / "public").mkdir(exist_ok=True)
ico.save(RAIZ / "public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("public/favicon.ico (16, 32, 48)")
