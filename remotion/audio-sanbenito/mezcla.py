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


def estereo(y, lado=0.0):
    a = (lado + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)])


def caja_registradora(r):
    """¡ka-ching!: dos campanitas metálicas y el cajón que se abre"""
    n = ns(1.2)
    tt = np.arange(n) / SR
    y = np.zeros(n)
    for inicio, (f1, f2) in [(0.0, (2350, 3530)), (0.09, (2790, 4190))]:
        k = ns(inicio)
        u = tt[: n - k]
        campana = (np.sin(2 * np.pi * f1 * u) + 0.6 * np.sin(2 * np.pi * f2 * u) + 0.3 * np.sin(2 * np.pi * f1 * 2.76 * u)) * np.exp(-u / 0.35)
        y[k:] += campana * (1 - np.exp(-u / 0.002))
    k = ns(0.16)
    cajon = bp(r.standard_normal(ns(0.25)), 120, 1400, 2) * np.exp(-np.arange(ns(0.25)) / SR / 0.06)
    y[k : k + len(cajon)] += cajon * 0.9
    return estereo(y * 0.3, 0.15)


def brillo(r, dur=0.9):
    """destellos: pings agudos al azar que se apagan (para las letras doradas)"""
    n = ns(dur)
    L_ = np.zeros(n)
    R_ = np.zeros(n)
    for _ in range(18):
        k = int(r.uniform(0, 0.55) * SR)
        f = r.uniform(4200, 9000)
        m = n - k
        u = np.arange(m) / SR
        ping = np.sin(2 * np.pi * f * u) * np.exp(-u / r.uniform(0.05, 0.16)) * r.uniform(0.3, 1)
        lado = r.uniform(-0.8, 0.8)
        L_[k:] += ping * np.cos((lado + 1) * np.pi / 4)
        R_[k:] += ping * np.sin((lado + 1) * np.pi / 4)
    env = np.minimum(1, np.arange(n) / ns(0.05))
    return np.stack([L_, R_]) * env * 0.12


def impacto(r):
    """golpe de cine para el logo: sub que baja y un poco de aire"""
    n = ns(1.6)
    tt = np.arange(n) / SR
    f = 62 * np.exp(-tt / 0.5) + 34
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.55) * (1 - np.exp(-tt / 0.004))
    aire = bp(r.standard_normal(n), 200, 2500, 1) * np.exp(-tt / 0.18) * 0.25
    return estereo((sub * 0.9 + aire) * 0.55, 0.0)


def obturador(r):
    """clic-clac de cámara de fotos (cuando el negocio sube fotos)"""
    n = ns(0.22)
    y = np.zeros(n)
    for inicio, (lo, hi), g in [(0.0, (1500, 7000), 1.0), (0.085, (900, 5000), 0.7)]:
        k = ns(inicio)
        m = ns(0.05)
        y[k : k + m] += bp(r.standard_normal(m), lo, hi, 2) * np.exp(-np.arange(m) / SR / 0.012) * g
    return estereo(y * 0.5, -0.2)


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
    # Ficha del producto: toque en el nombre, se abre, dos toques en «+» y «Agregar al ticket»
    eventos += [(en("ficha", "ficha", -15), "menu", -11), (en("ficha", "ficha", -6), "vista", -12)]
    eventos += [(en("ficha", "cantidad", -7), "mas", -12), (en("ficha", "cantidad", 3), "mas", -12), (en("ficha", "cantidad", 17), "agregar", -8)]
    # Seguir comprando: toque, vuelve a los productos y el ticket guardado brilla
    eventos += [(en("seguir", "toque", -1), "menu", -11), (en("seguir", "toque", 8), "vista", -13), (en("seguir", "espera", -4), "brillo", -12)]
    eventos.append((en("ticket", "imprime", -12), "ticket-abrir", -10))
    for k in range(3):
        eventos.append((en("ticket", "imprime", -4 + k * 30), "impresion", -7))
    eventos.append((en("ticket", "total"), "registro", -10))
    for momento in ("nombre", "dni", "celular", "domicilio"):
        eventos.append((en("registro", momento, -2), "mas", -14))
    eventos.append((en("registro", "guardado", -2), "registro", -9))
    eventos += [(en("envio", "pagos", -2), "pestana", -12), (en("envio", "dolares", -3), "menu", -11)]
    eventos += [(en("envio", "toque", -1), "menu", -11), (en("envio", "toque", 6), "pedido", -6), (en("envio", "mensaje", -2), "nuevo", -10), (en("envio", "listo", -2), "listo", -7)]
    # AGL · Pedidos: llega el pedido, se mira el ticket y un toque lo marca listo
    eventos += [(en("pedidos", "llega", -2), "nuevo", -9), (en("pedidos", "datos", -4), "vista", -12), (en("pedidos", "toque", -1), "menu", -11), (en("pedidos", "toque", 4), "listo", -8)]
    eventos.append((en("ofertas", "afiches", -4), "mas", -9))
    eventos.append((en("ofertas", "etiquetas", -4), "agregar", -11))
    # Frutas y verduras: la página entra, brilla «todos los jueves» y cambia de producto con un toque
    eventos += [(en("verduras", "jueves", -6), "brillo", -11), (en("verduras", "frutas", -4), "vista", -13)]
    for momento, corr in (("frutas", 22), ("semana", -4), ("proximo", -2)):
        eventos.append((en("verduras", momento, corr), "pestana", -12))
    eventos.append((en("verduras", "semana", -6), "brillo", -12))
    # Bebidas: la curva se desliza dos veces, un toque en la del medio y brilla el precio
    eventos.append((en("bebidas", "titulo", -6), "brillo", -12))
    for corr in (0, 18):
        eventos.append((en("bebidas", "desliza", corr), "pestana", -12))
    eventos += [(en("bebidas", "toque", 2), "menu", -11), (en("bebidas", "toque", 12), "vista", -12), (en("bebidas", "precio", -4), "brillo", -11)]
    # Helados: la bandeja gira sola, el dedo la arrastra (aire y un clic al acomodarse), brillan los sabores
    # y el toque en AGREGAR suma el balde al ticket
    eventos.append((en("navidad", "titulo", -10), "brillo", -12))
    eventos += [(en("navidad", "combos", -4), "pestana", -13), (en("navidad", "combos", 8), "pestana", -15), (en("navidad", "combos", 16), "pestana", -15)]
    eventos.append((en("navidad", "precio", -3), "mas", -11))
    eventos.append((en("helados", "titulo", -14), "pestana", -14))
    eventos += [(en("helados", "gira", -4), "barrido", -17), (en("helados", "gira", 16), "pestana", -12)]
    eventos.append((en("helados", "sabores", -6), "brillo", -12))
    eventos += [(en("helados", "agregar", -3), "menu", -11), (en("helados", "agregar", 0), "agregar", -8), (en("helados", "agregar", 10), "mas", -13)]
    eventos.append((en("temas", "noche", -6), "vista", -10))
    eventos.append((en("temas", "fecha", -4), "pestana", -11))
    eventos.append((en("temas", "fiesta", -2), "listo", -12))
    eventos += [(en("negocio", "precios", -2), "vista", -12), (en("negocio", "fotos", -4), "nuevo", -11), (en("negocio", "recorte", -4), "registro", -12), (en("negocio", "tres", -6), "mas", -10)]
    # Tu opinión: las cinco estrellas se encienden una tras otra, y los toques en lo mejor y lo que hay que mejorar
    eventos.append((en("opiniones", "estrellas", -6), "brillo", -10))
    for k in range(5):
        eventos.append((en("opiniones", "estrellas", -2 + k * 5), "mas", -15))
    eventos += [(en("opiniones", "gusto", -3), "pestana", -11), (en("opiniones", "mejorar", -3), "pestana", -11), (en("opiniones", "mejorar", 34), "listo", -13)]
    for momento in ("pinA", "pinB"):
        eventos.append((en("ubicacion", momento, 8), "pestana", -6))

    # Efectos nuevos: caja registradora en el total, brillos en las letras doradas, impacto en el logo
    eventos.append((en("ticket", "total", 2), "caja", -9))
    eventos.append((en("apertura", "letras", -4), "brillo", -10))
    eventos.append((en("catalogo", "contador", -4), "brillo", -12))
    eventos.append((en("cierre", "letras", -6), "impacto", -6))
    eventos.append((en("cierre", "letras", 0), "brillo", -9))
    eventos.append((en("cierre", "cta", -2), "brillo", -11))
    eventos.append((en("cierre", "url", -4), "brillo", -10))
    eventos.append((en("negocio", "fotos", 0), "obturador", -8))

    sintes = {"caja": caja_registradora, "brillo": brillo, "impacto": impacto, "obturador": obturador}
    for cuadro, nombre, db in eventos:
        x = barrido(r) if nombre == "barrido" else sintes[nombre](r) if nombre in sintes else s[nombre]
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
