"""Texturas del sitio hechas con fotos reales de dominio público (CC0), todas sin costuras.

Origen (todas CC0, se pueden usar y modificar sin atribución):
  - Piedra de lapislázuli: veta real de ambientCG "Marble023" (mármol con venas de calcita),
    teñida en el sitio con el azul de la marca (soft-light) y con las motas de pirita encima.
  - Papel (secciones claras, ticket, etiquetas de precio): ambientCG "Paper001".
  - Oro cepillado (botones dorados): ambientCG "Metal009" (metal cepillado).
  - Terciopelo (ofertas, pasillos carmesí): Poly Haven "velour_velvet".
  - Mármol del mostrador 3D: ambientCG "Marble021".
  https://ambientcg.com  ·  https://polyhaven.com

Uso: python3 scripts/texturas-reales.py <carpeta con los *_Color.jpg> public/texturas
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps


def gris(ruta):
    return np.asarray(ImageOps.grayscale(Image.open(ruta)), dtype=np.float32) / 255.0


def centrar(x, medio=0.5, contraste=1.0):
    """lleva la textura a un gris medio (neutro en soft-light) con el contraste pedido"""
    x = (x - x.mean()) / (x.std() + 1e-6)
    return np.clip(medio + x * 0.12 * contraste, 0, 1)


def guardar(x, ruta, lado, calidad=82):
    im = Image.fromarray((x * 255).round().astype(np.uint8), "L")
    if im.width != lado:
        im = im.resize((lado, lado), Image.LANCZOS)
    im.save(ruta, "WEBP", quality=calidad, method=6)
    print(f"{ruta.name:18} {ruta.stat().st_size // 1024} KB")


def main():
    origen, salida = Path(sys.argv[1]), Path(sys.argv[2])
    salida.mkdir(parents=True, exist_ok=True)
    # Lapislázuli: la veta blanca de la calcita sobresale; el resto queda en gris medio
    lapis = gris(origen / "Marble023_2K-JPG_Color.jpg")
    lapis = centrar(lapis, 0.5, 1.4)
    guardar(lapis, salida / "lapis.webp", 1024, 80)
    # Papel: casi blanco (se usa con multiply), con la fibra real
    papel = gris(origen / "Paper001_1K-JPG_Color.jpg")
    papel = np.clip(0.965 + (papel - papel.mean()) * 1.4, 0, 1)
    guardar(papel, salida / "papel.webp", 1024, 88)
    # Oro cepillado: rayado real del metal, suave
    metal = gris(origen / "Metal009_1K-JPG_Color.jpg")
    guardar(centrar(metal, 0.5, 0.9), salida / "cepillado.webp", 1024, 82)
    # Terciopelo: pelo y pliegues reales de la tela
    tela = gris(origen / "velour_velvet_Color.jpg")
    guardar(centrar(tela, 0.5, 1.1), salida / "terciopelo.webp", 1024, 72)
    # Mármol claro del mostrador (color real, para el material 3D)
    # (las vetas originales son muy tenues: se duplica el contraste para que se lean en el 3D)
    m = np.asarray(Image.open(origen / "Marble021_1K-JPG_Color.jpg").convert("RGB"), dtype=np.float32)
    m = np.clip(m.mean((0, 1)) + (m - m.mean((0, 1))) * 2.2, 0, 255)
    marmol = Image.fromarray(m.round().astype(np.uint8), "RGB")
    marmol.save(salida / "marmol.webp", "WEBP", quality=84, method=6)
    print(f"{'marmol.webp':18} {(salida / 'marmol.webp').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
