"""Texturas del sitio, generadas por procedimiento y sin costuras (se repiten en mosaico sin que se note).

Ruido periódico por FFT (filtrado 1/f en frecuencia) y deformación de dominio con muestreo envolvente,
así cada textura empalma consigo misma por los cuatro lados.

Uso: python3 scripts/texturas.py public/texturas
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

N = 1024
R = np.random.default_rng(1961)


def ruido(n=N, beta=2.0, fmin=2.0, fmax=None, rng=R):
    """ruido periódico con espectro 1/f^beta entre fmin y fmax (ciclos por tile), normalizado a media 0 y desvío 1"""
    w = rng.standard_normal((n, n))
    F = np.fft.fft2(w)
    fy = np.fft.fftfreq(n)[:, None] * n
    fx = np.fft.fftfreq(n)[None, :] * n
    f = np.sqrt(fx ** 2 + fy ** 2)
    filtro = np.where(f >= fmin, 1.0 / np.maximum(f, 1e-6) ** (beta / 2), 0.0)
    if fmax:
        filtro *= np.exp(-((f / fmax) ** 4))
    r = np.real(np.fft.ifft2(F * filtro))
    return (r - r.mean()) / (r.std() + 1e-9)


def anisotropo(n=N, ancho=0.004, rng=R):
    """vetas horizontales finas (metal cepillado): casi sin variación en x a baja frecuencia"""
    w = rng.standard_normal((n, n))
    F = np.fft.fft2(w)
    fy = np.fft.fftfreq(n)[:, None] * n
    fx = np.fft.fftfreq(n)[None, :] * n
    filtro = np.exp(-(fx / (n * ancho)) ** 2) * (np.abs(fy) > 1) / np.maximum(np.abs(fy), 1) ** 0.35
    r = np.real(np.fft.ifft2(F * filtro))
    return (r - r.mean()) / (r.std() + 1e-9)


def deformar(campo, dx, dy, k):
    """deformación de dominio con envoltura (mantiene la textura sin costuras)"""
    n = campo.shape[0]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    return ndimage.map_coordinates(campo, [yy + k * dy, xx + k * dx], order=1, mode="grid-wrap")


def gris(x, archivo, calidad=90):
    img = Image.fromarray(np.clip(x * 255, 0, 255).round().astype(np.uint8), "L")
    if archivo.suffix == ".webp":
        img.save(archivo, "WEBP", quality=calidad, method=6)
    else:
        img.save(archivo)


def lapislazuli():
    """piedra: nubes del azul (más y menos profundo), vetas de calcita blanquecina y moteado fino.
    Se usa en gris con mezcla soft-light sobre el color de la marca (0,5 = neutro)."""
    nubes = ruido(beta=3.2, fmin=1)
    moteado = ruido(beta=1.6, fmin=24, fmax=320)
    wx, wy = ruido(beta=3.0, fmin=1), ruido(beta=3.0, fmin=1)
    banda = ruido(beta=2.4, fmin=3, fmax=60)
    banda = deformar(banda, wx, wy, 70)
    vetas = np.clip(1 - np.abs(banda) * 3.2, 0, 1) ** 6          # filamentos donde la banda cruza cero
    mascara = np.clip(ruido(beta=3.0, fmin=1) * 0.8 + 0.2, 0, 1)  # las vetas aparecen solo en partes
    nube_calcita = np.clip(deformar(ruido(beta=2.8, fmin=2), wx, wy, 40) - 1.0, 0, None) * 0.25
    x = 0.5 + 0.11 * nubes + 0.035 * moteado + 0.38 * vetas * mascara + nube_calcita
    return np.clip(x, 0, 1), vetas * mascara


def pirita(vetas):
    """motas de pirita: escamas doradas irregulares, más densas cerca de las vetas, con brillo metálico.
    Se dibuja al doble de tamaño y se reduce (bordes suaves)."""
    E = 2
    n = N * E
    acum = np.zeros((n, n, 4), np.float32)
    prob = ndimage.gaussian_filter(vetas, 12, mode="wrap")
    prob = 0.35 + prob / (prob.max() + 1e-9) * 1.6
    prob /= prob.sum()
    cantidad = 900
    idx = R.choice(N * N, size=cantidad, p=prob.ravel())
    yy, xx = np.divmod(idx, N)
    for y, x in zip(yy, xx):
        radio = float(np.clip(R.lognormal(0.0, 0.55), 0.5, 4.2)) * E
        partes = R.integers(1, 4)
        caja = int(radio * 3 + 4)
        oy, ox = np.mgrid[-caja:caja + 1, -caja:caja + 1].astype(np.float32)
        forma = np.zeros_like(oy)
        for _ in range(partes):
            cx, cy = R.normal(0, radio * 0.5, 2)
            ang = R.uniform(0, np.pi)
            rx, ry = radio * R.uniform(0.6, 1.2), radio * R.uniform(0.35, 0.8)
            ca, sa = np.cos(ang), np.sin(ang)
            u = ((ox - cx) * ca + (oy - cy) * sa) / rx
            v = (-(ox - cx) * sa + (oy - cy) * ca) / ry
            forma = np.maximum(forma, np.clip(1.6 - (u * u + v * v) * 1.6, 0, 1))
        # brillo: luz desde arriba a la izquierda, con un destello en algunas
        luz = np.clip(0.55 - (ox + oy) / (radio * 4 + 1e-6), 0, 1)
        destello = (R.random() < 0.25) * np.clip(1 - ((ox + radio * 0.3) ** 2 + (oy + radio * 0.3) ** 2) / (radio * 0.6 + 0.5) ** 2, 0, 1)
        r = 0.55 + 0.4 * luz + 0.3 * destello
        g = 0.42 + 0.36 * luz + 0.3 * destello
        b = 0.16 + 0.18 * luz + 0.35 * destello
        alfa = forma * R.uniform(0.55, 1.0)
        ys = (y * E + oy.astype(int)) % n
        xs = (x * E + ox.astype(int)) % n
        for c, val in enumerate([r, g, b]):
            acum[ys, xs, c] = acum[ys, xs, c] * (1 - alfa) + np.clip(val, 0, 1) * alfa
        acum[ys, xs, 3] = np.maximum(acum[ys, xs, 3], alfa)
    img = Image.fromarray((acum * 255).clip(0, 255).astype(np.uint8), "RGBA").resize((N, N), Image.LANCZOS)
    return img


def papel():
    """papel marfil: fibras largas apenas más oscuras, moteado suave y grano. Casi blanco (se usa con multiply)."""
    x = np.ones((N, N), np.float32) * 0.975
    x += 0.012 * ruido(beta=3.0, fmin=2)
    x += 0.008 * ruido(beta=0.8, fmin=80, fmax=500)
    fibras = np.zeros((N, N), np.float32)
    for _ in range(2600):
        largo = R.uniform(8, 70)
        ang = R.uniform(0, np.pi)
        curva = R.normal(0, 0.02)
        x0, y0 = R.uniform(0, N, 2)
        pasos = int(largo * 1.5)
        intens = R.uniform(0.25, 1.0)
        for k in range(pasos):
            a = ang + curva * k
            px = int(x0 + np.cos(a) * k * 0.66) % N
            py = int(y0 + np.sin(a) * k * 0.66) % N
            fibras[py, px] = max(fibras[py, px], intens)
    fibras = ndimage.gaussian_filter(fibras, 0.6, mode="wrap")
    x -= 0.05 * fibras
    return np.clip(x, 0, 1)


def cepillado():
    """oro cepillado: vetas horizontales muy finas y rectas, de bajo contraste, gris centrado (soft-light)"""
    a = anisotropo(ancho=0.0015)
    fino = anisotropo(ancho=0.0008)
    ond = ruido(beta=3.4, fmin=1)
    a = deformar(a, np.zeros_like(ond), ond, 1.2)
    return np.clip(0.5 + 0.055 * a + 0.035 * fino + 0.02 * ruido(beta=3.0, fmin=1), 0, 1)


def terciopelo():
    """terciopelo: pliegues amplios y suaves; donde el pelo se inclina (pendiente del pliegue) toma brillo"""
    p = ruido(beta=4.2, fmin=1)
    wx, wy = ruido(beta=3.6, fmin=1), ruido(beta=3.6, fmin=1)
    p = deformar(p, wx, wy, 22)
    p = ndimage.gaussian_filter(p, 6, mode="wrap")
    gy, gx = np.gradient(p)
    brillo = np.clip((gx * 0.7 - gy * 0.7) / (np.percentile(np.abs(gx) + np.abs(gy), 99) + 1e-9), -1, 1)
    x = 0.5 + 0.07 * p / (np.abs(p).max() + 1e-9) * 2 + 0.09 * brillo + 0.012 * ruido(beta=0.4, fmin=300)
    return np.clip(x, 0, 1)


def grano():
    """grano de película fino y neutro (256 px), para dar materia a las superficies oscuras"""
    g = R.standard_normal((256, 256))
    g = ndimage.gaussian_filter(g, 0.55, mode="wrap")
    g = g / g.std()
    return np.clip(0.5 + 0.11 * g, 0, 1)


if __name__ == "__main__":
    salida = Path(sys.argv[1])
    salida.mkdir(parents=True, exist_ok=True)
    lap, vetas = lapislazuli()
    gris(lap, salida / "lapis.webp", 84)
    # pirita y grano van en WebP sin pérdida: el grano fino se ensucia con la compresión común
    pirita(vetas).save(salida / "pirita.webp", "WEBP", lossless=True, method=6)
    gris(papel(), salida / "papel.webp", 90)
    gris(cepillado(), salida / "cepillado.webp", 80)
    gris(terciopelo(), salida / "terciopelo.webp", 82)
    Image.fromarray(np.clip(grano() * 255, 0, 255).round().astype(np.uint8), "L").save(
        salida / "grano.webp", "WEBP", lossless=True, method=6)
    for f in sorted(salida.iterdir()):
        print(f"{f.name:16} {f.stat().st_size // 1024} KB")
