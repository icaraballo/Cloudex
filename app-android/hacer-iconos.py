"""Genera el logo de Cloudex en todos los tamaños: `python hacer-iconos.py`.

Parte de un único dibujo (la nube con el contorno amarillo, en una cuadrícula de 64) y deja:
  - web (../public): favicon.svg, logo.svg, apple-touch-icon.png, icon-192.png, icon-512.png, og.png (tarjeta al compartir el enlace)
  - Android (android/app/src/main/res): iconos del lanzador (mipmap-*), icono adaptable (fondo + primer plano) y pantalla de arranque (drawable*/splash.png)
Necesita Chrome (para dibujar el SVG) y Pillow. Las fuentes del nombre salen de ../node_modules/@fontsource/baloo-2.
"""
import io, pathlib, subprocess, sys, tempfile
from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent
WEB = AQUI.parent / "public"
RES = AQUI / "android" / "app" / "src" / "main" / "res"
FUENTE = (AQUI.parent / "node_modules" / "@fontsource" / "baloo-2" / "files" / "baloo-2-latin-800-normal.woff2").as_uri()
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
TMP = pathlib.Path(tempfile.mkdtemp(prefix="cloudex-iconos-"))

NUBE = "M20 44a10 10 0 0 1-1-19.9A13 13 0 0 1 44 22a11 11 0 0 1 1 22z"
CIELO = ('<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#16478f"/><stop offset=".5" stop-color="#3f7fd0"/>'
         '<stop offset=".82" stop-color="#8e9fd6"/><stop offset="1" stop-color="#ee8f72"/></linearGradient>')


def arte(escala, cy=33):
    """La nube blanca con el contorno amarillo (y su sombra azul noche), centrada en x=32."""
    trazo = 'fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="93 7" stroke-dashoffset="-4"'
    return (f'<g transform="translate(32 {cy}) scale({escala}) translate(-32.5 -27)">'
            f'<path d="{NUBE}" fill="#fff"/>'
            '<g transform="translate(32.5 26.5) rotate(-5) scale(1.17) translate(-32.5 -26.5)">'
            f'<path d="{NUBE}" {trazo} stroke="#0b1f33" stroke-opacity=".28" stroke-width="5.4"/>'
            f'<path d="{NUBE}" {trazo} stroke="#ffc93c" stroke-width="3.5"/>'
            '</g></g>')


def svg(fondo, contenido, caja=64):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {caja} {caja}"><defs>{CIELO}</defs>'
            f'{fondo}{contenido}</svg>')


FONDO_REDONDO = '<rect width="64" height="64" rx="14" fill="url(#cielo)"/>'
FONDO_CUADRADO = '<rect width="64" height="64" fill="url(#cielo)"/>'
LOGO = svg(FONDO_REDONDO, arte(0.9))               # el logo tal cual
LOGO_CUADRADO = svg(FONDO_CUADRADO, arte(0.9))     # sin esquinas, para iconos que el sistema recorta
FONDO_ADAPTABLE = svg(FONDO_CUADRADO, "")          # fondo del icono adaptable
PRIMER_PLANO = svg("", arte(0.66, 32.6))           # nube en la zona segura (66 de 108)
REDONDO = svg('<circle cx="32" cy="32" r="32" fill="url(#cielo)"/>', arte(0.84))


def dibujar(html, ancho, alto, salida=None):
    """Dibuja una página con Chrome (fondo transparente) y devuelve la imagen."""
    pagina = TMP / "p.html"
    pagina.write_text(f'<!doctype html><meta charset="utf-8"><style>@font-face{{font-family:B;src:url("{FUENTE}")}}'
                      f'html,body{{margin:0;background:transparent}}</style>{html}', encoding="utf-8")
    png = TMP / "p.png"
    png.unlink(missing_ok=True)
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    "--default-background-color=00000000", "--allow-file-access-from-files", "--virtual-time-budget=3000",
                    f"--user-data-dir={TMP / 'perfil'}", f"--window-size={ancho},{alto + 200}",
                    f"--screenshot={png}", pagina.as_uri()], check=True, capture_output=True)
    img = Image.open(png).convert("RGBA").crop((0, 0, ancho, alto))
    if salida:
        salida = pathlib.Path(salida)
        salida.parent.mkdir(parents=True, exist_ok=True)
        (img.convert("RGB") if salida.suffix == ".png" and salida.name == "og.png" else img).save(salida)
    return img


def maestro(contenido_svg, lado=1024):
    return dibujar(f'<div style="width:{lado}px;height:{lado}px">{contenido_svg.replace("<svg ", f"<svg width={lado} height={lado} ")}</div>', lado, lado)


def a_tamano(img, lado, salida):
    salida = pathlib.Path(salida)
    salida.parent.mkdir(parents=True, exist_ok=True)
    img.resize((lado, lado), Image.LANCZOS).save(salida)


def main():
    # --- Web ---
    (WEB / "favicon.svg").write_text(LOGO, encoding="utf-8")
    (WEB / "logo.svg").write_text(LOGO, encoding="utf-8")
    logo = maestro(LOGO)
    cuadrado = maestro(LOGO_CUADRADO)
    a_tamano(cuadrado, 180, WEB / "apple-touch-icon.png")
    a_tamano(logo, 192, WEB / "icon-192.png")
    a_tamano(logo, 512, WEB / "icon-512.png")

    # --- Android: lanzador ---
    redondo = maestro(REDONDO)
    fondo = maestro(FONDO_ADAPTABLE)
    primer_plano = maestro(PRIMER_PLANO)
    for dens, lado in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        a_tamano(logo, lado, RES / f"mipmap-{dens}" / "ic_launcher.png")
        a_tamano(redondo, lado, RES / f"mipmap-{dens}" / "ic_launcher_round.png")
    for dens, lado in {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}.items():
        a_tamano(primer_plano, lado, RES / f"mipmap-{dens}" / "ic_launcher_foreground.png")
        a_tamano(fondo, lado, RES / f"mipmap-{dens}" / "ic_launcher_fondo.png")
    for xml in ("ic_launcher.xml", "ic_launcher_round.xml"):
        f = RES / "mipmap-anydpi-v26" / xml
        f.write_text(f.read_text(encoding="utf-8").replace("@color/ic_launcher_background", "@mipmap/ic_launcher_fondo"), encoding="utf-8")

    # --- Android: pantalla de arranque (logo y nombre sobre azul noche) ---
    for carpeta in sorted(RES.glob("drawable*/splash.png")):
        ancho, alto = Image.open(carpeta).size
        lado = round(min(ancho, alto) * 0.34)
        html = (f'<div style="width:{ancho}px;height:{alto}px;background:radial-gradient(ellipse at 50% 45%,#13304f,#0b1424 70%);'
                f'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:{lado * 0.12}px">'
                f'{LOGO.replace("<svg ", f"<svg width={lado} height={lado} ")}'
                f'<div style="font:800 {lado * 0.3}px B,sans-serif;color:#fff;letter-spacing:-0.01em">Cloudex</div></div>')
        dibujar(html, ancho, alto).convert("RGB").save(carpeta)

    # --- Tarjeta al compartir el enlace (1200x630) ---
    og = ('<div style="width:1200px;height:630px;background:radial-gradient(ellipse at 22% 40%,#1c4a7d,#0b1424 70%);'
          'display:flex;align-items:center;gap:64px;padding:0 90px;box-sizing:border-box">'
          f'{LOGO.replace("<svg ", "<svg width=340 height=340 ")}'
          '<div><div style="font:800 150px/1 B,sans-serif;color:#fff;letter-spacing:-0.01em">Cloudex</div>'
          '<div style="font:700 44px/1.25 B,sans-serif;color:#ffc93c;margin-top:18px">Mira arriba. Dibuja lo que ves.</div>'
          '<div style="font:600 30px/1.35 B,sans-serif;color:#b8c6dd;margin-top:14px;max-width:620px">'
          'Fotografía nubes y descubre con IA qué son.</div></div></div>')
    dibujar(og, 1200, 630, WEB / "og.png")
    print("Hecho.")


if __name__ == "__main__":
    sys.exit(main())
