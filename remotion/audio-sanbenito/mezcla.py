# Efectos + música → mezcla.wav del video de San Benito.
# Los efectos son los sonidos propios del sitio (hechos con earshot) y barridos de aire
# sintetizados para cada transición; caen en los cuadros de la línea de tiempo (linea.json).
# Master: -14 LUFS integrados, picos reales <= -1 dBTP, 48 kHz estéreo, duración exacta.
import json
import os
import subprocess
import numpy as np
from scipy import ndimage
from dsp import SR, ns, rng, pan, place, read_wav, write_wav, integrated, true_peak, bp, dbg, fades, momentary_max

AQUI = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(AQUI, "..", "src", "sanbenito", "linea.json")))
FPS = L["fps"]
DUR = L["duracion"] / FPS
N = ns(DUR)
SONIDOS = os.path.join(AQUI, "..", "public", "sanbenito", "sonidos")
E = L["escenas"]
M = L["momentos"]


def sonido(nombre):
    """decodifica el mp3 del sitio a 48 kHz estéreo"""
    crudo = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", os.path.join(SONIDOS, f"{nombre}.mp3"), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(crudo, "<f4").reshape(-1, 2).T.astype(np.float64)


def barrido(r, dur=0.75):
    """aire que pasa: ruido filtrado cuyo centro sube, con envolvente suave"""
    n = ns(dur)
    t = np.arange(n) / SR
    ruido = r.standard_normal(n)
    partes = []
    for k, (lo, hi) in enumerate([(300, 900), (700, 2000), (1500, 4500), (3000, 9000)]):
        peso = np.exp(-((t / dur - (0.2 + 0.2 * k)) ** 2) / 0.03)
        partes.append(bp(ruido, lo, hi, 1) * peso)
    y = sum(partes) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.6
    lado = np.linspace(-0.6, 0.6, n)
    return np.stack([y * np.cos((lado + 1) * np.pi / 4), y * np.sin((lado + 1) * np.pi / 4)]) * 0.5


def t(cuadro):
    return cuadro / FPS


def efectos():
    r = rng(28)
    buf = np.zeros((2, N))
    s = {n: sonido(n) for n in ["agregar", "quitar", "ticket-abrir", "impresion", "pedido", "listo", "menu", "pestana", "mas", "nuevo", "registro", "vista"]}
    eventos = []  # (cuadro, sonido, ganancia dB)
    # barridos de luz entre escenas
    for clave in list(E)[1:]:
        eventos.append((E[clave]["desde"] - 12, "barrido", -16))
    # Los efectos caen en los mismos cuadros en que la voz nombra cada cosa (linea.json → momentos)
    def en(escena, momento, corr=0):
        return E[escena]["desde"] + M[escena][momento] + corr

    eventos.append((en("apertura", "letras", -14), "pestana", -12))
    eventos.append((en("carrusel", "mano", -10), "vista", -14))
    eventos.append((en("catalogo", "pasillos", -2), "pestana", -11))
    eventos.append((en("catalogo", "primero", -4), "pestana", -10))
    eventos.append((en("catalogo", "ultimo", -4), "pestana", -10))
    for momento in ("toque1", "toque2"):
        eventos += [(en("buscar", momento, -1), "menu", -12), (en("buscar", momento, 2), "agregar", -8), (en("buscar", momento, 24), "vista", -12)]
    eventos.append((en("ticket", "imprime", -12), "ticket-abrir", -10))
    for k in range(3):
        eventos.append((en("ticket", "imprime", -4 + k * 30), "impresion", -7))
    eventos.append((en("ticket", "total"), "registro", -10))
    for momento in ("nombre", "celular", "domicilio"):
        eventos.append((en("registro", momento, -2), "mas", -14))
    eventos.append((en("registro", "guardado", -2), "registro", -9))
    eventos += [(en("envio", "toque", -1), "menu", -11), (en("envio", "toque", 6), "pedido", -6), (en("envio", "mensaje", -2), "nuevo", -10), (en("envio", "listo", -2), "listo", -7)]
    eventos.append((en("ofertas", "afiches", -4), "mas", -9))
    eventos.append((en("ofertas", "etiquetas", -4), "agregar", -11))
    eventos.append((en("temas", "noche", -6), "vista", -10))
    eventos.append((en("temas", "fecha", -4), "pestana", -11))
    eventos.append((en("temas", "fiesta", -2), "listo", -12))
    eventos += [(en("negocio", "precios", -2), "vista", -12), (en("negocio", "fotos", -4), "nuevo", -11), (en("negocio", "recorte", -4), "registro", -12), (en("negocio", "tres", -6), "mas", -10)]
    for momento in ("pinA", "pinB"):
        eventos.append((en("ubicacion", momento, 8), "pestana", -6))

    for cuadro, nombre, db in eventos:
        x = barrido(r) if nombre == "barrido" else s[nombre]
        place(buf, x, t(cuadro), dbg(db))
    return buf, eventos


def voz_en_off():
    """las frases de narracion.py, cada una en su cuadro, a 48 kHz, apenas a la derecha del centro"""
    from scipy.signal import resample_poly

    buf = np.zeros((2, N))
    carpeta = os.path.join(AQUI, "..", "public", "sanbenito", "audio", "voz")
    for pista in L["voz"]:
        x, sr = read_wav(os.path.join(carpeta, pista["archivo"]))
        mono = x.mean(axis=0) if x.ndim == 2 else x
        mono = resample_poly(mono, SR, sr) if sr != SR else mono
        # un poco de cuerpo y presencia (voz de locutora, cálida)
        mono = mono + 0.18 * bp(mono, 2500, 5000, 1)
        place(buf, np.stack([mono * 0.98, mono * 1.0]), t(pista["desde"]))
    return buf


def limitar(x, techo_db=-1.3):
    """limitador con anticipación (5 ms) y liberación suave"""
    techo = dbg(techo_db)
    pico = np.max(np.abs(x), axis=0)
    adelanto = ns(0.005)
    pico = ndimage.maximum_filter1d(pico, size=adelanto * 2 + 1)
    g = np.minimum(1.0, techo / np.maximum(pico, 1e-9))
    alfa = np.exp(-1 / (0.08 * SR))
    for i in range(1, len(g)):  # liberación
        g[i] = min(g[i], 1 - (1 - g[i - 1]) * alfa) if g[i] > g[i - 1] else g[i]
    return x * g[None, :]


if __name__ == "__main__":
    musica, sr = read_wav(os.path.join(AQUI, "musica.wav"))
    musica = musica[:, :N]
    musica = np.pad(musica, ((0, 0), (0, N - musica.shape[1])))
    sfx, eventos = efectos()
    voz = voz_en_off()
    # Voz al frente (-16 LUFS); la música baja 8 dB mientras habla (con ataque y liberación suaves)
    voz *= dbg(-16.0 - integrated(voz))
    musica *= dbg(-19.0 - integrated(musica))
    sfx *= dbg(-20.5 - integrated(sfx))
    activa = np.abs(voz).max(axis=0) > dbg(-45)
    activa = ndimage.maximum_filter1d(activa.astype(float), size=ns(0.25))
    cuanto = ndimage.uniform_filter1d(activa, size=ns(0.35))
    musica *= dbg(-8.0 * cuanto)[None, :]
    sfx *= dbg(-4.0 * cuanto)[None, :]
    mezcla = musica + sfx + voz
    mezcla *= dbg(-14.0 - integrated(mezcla))
    mezcla = limitar(mezcla, -1.9)
    for _ in range(3):
        tp = true_peak(mezcla)
        if tp <= -1.0:
            break
        mezcla = limitar(mezcla, -1.3 - (tp + 1.0) - 0.2)
    # margen final para los picos entre muestras (true peak <= -1 dBTP)
    tp = true_peak(mezcla)
    if tp > -1.1:
        mezcla *= dbg(-1.1 - tp)
    mezcla = fades(mezcla, 0.005, 0.3)
    destino = os.path.join(AQUI, "..", "public", "sanbenito", "audio")
    os.makedirs(destino, exist_ok=True)
    write_wav(os.path.join(destino, "mezcla.wav"), mezcla, bits=16)
    write_wav(os.path.join(AQUI, "efectos.wav"), sfx)
    print(f"mezcla.wav {mezcla.shape[1] / SR:.3f} s, {integrated(mezcla):.1f} LUFS, pico real {true_peak(mezcla):.2f} dBTP, {len(eventos)} efectos")
