# Voz en off del video de San Benito y línea de tiempo sincronizada con ella.
#
# 1. Cada escena tiene una frase. Se sintetiza con Piper (voz es_AR "daniela", acento rioplatense).
# 2. Whisper encuentra en qué momento se dice cada palabra clave ("ticket", "domicilio", "noche"...).
# 3. Con eso se escribe src/sanbenito/linea.json: duración de cada escena (en medios compases de la
#    música, así los cortes caen en el tiempo) y los cuadros en que tiene que aparecer cada cosa.
#    Regla: cuando la voz nombra algo, ese algo entra en escena en ese mismo cuadro.
#
# Uso: python3 narracion.py ruta/al/modelo/es_AR-daniela-high.onnx
# (pide piper-tts y faster-whisper; el modelo de voz se baja de huggingface.co/rhasspy/piper-voices)
#
# SOLO=registro,pedidos python3 narracion.py … rehace solo esas frases y reusa las demás.
#
# Con una voz grabada por una persona (ver GUION-LOCUCION en el repositorio):
#   python3 narracion.py --grabada carpeta/con/los/archivos
# La carpeta tiene un archivo por frase, con su número y escena: 01-apertura.wav, 02-carrusel.m4a…
# (WAV, M4A o MP3). Se usa esa voz tal cual y Whisper vuelve a medir los tiempos y los subtítulos.
import difflib
import json
import os
import re
import sys
import unicodedata
import wave

import numpy as np
from scipy.signal import resample_poly

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, "..", "public", "sanbenito", "audio", "voz")
LINEA = os.path.join(AQUI, "..", "src", "sanbenito", "linea.json")
FPS = 30
MEDIO_COMPAS = 40  # 90 bpm: un compás = 80 cuadros
SOLAPE = 12
ANTES = 0.45  # segundos desde el corte hasta que empieza a hablar
DESPUES = 0.6
TOMAS = 6

# Voz de presentación, alegre: más rápida que una lectura (LARGO < 1.2 de antes), con más variación
# de entonación (RUIDO, RUIDO_W) y un tono y medio más aguda (sonrisa en la voz, sin cambiar el ritmo).
LARGO = 1.1
RUIDO = 0.667
RUIDO_W = 0.85
SEMITONOS = 1.5

# (escena, texto para la voz, palabras clave -> nombre del momento, mínimo de cuadros para la imagen)
# Guion de presentación: entusiasta, invita a entrar a la página nueva.
GUION = [
    ("apertura", "¡Bienvenidos a la nueva página de San Benito! Tu mejor elección, ¡ahora también en internet!",
     {"nueva": "nueva", "san": "letras", "mejor": "eslogan", "internet": "internet"}, 160),
    ("carrusel", "¡Mirá! Todo el almacén en tres dimensiones, ¡como si lo tuvieras en la mano!",
     {"todo": "titulo", "dimensiones": "tres", "mano": "mano"}, 160),
    ("catalogo", "¡Una gran variedad de productos, en dieciséis pasillos, del almacén a la perfumería!",
     {"variedad": "contador", "pasillos": "pasillos", "almacen": "primero", "perfumeria": "ultimo"}, 200),
    ("buscar", "Escribí las primeras letras, elegí de la lista, ¡y sumalo al ticket con un solo toque!",
     {"escribi": "busca", "sumalo": "toque1", "toque": "toque2"}, 160),
    ("ficha", "¡Tocá cualquier producto y mirá su ficha completa: la foto grande, el precio, las promos y cuántos llevás!",
     {"toca": "toque", "ficha": "ficha", "precio": "precio", "llevas": "cantidad"}, 200),
    ("seguir", "¿Te olvidaste de algo? Tocá seguir comprando, volvés a los productos, ¡y tu ticket te espera!",
     {"olvidaste": "pregunta", "seguir": "toque", "productos": "vuelve", "espera": "espera"}, 160),
    ("ticket", "¡Y el ticket se arma solito! Con las promociones aplicadas y el total al instante.",
     {"ticket": "imprime", "promociones": "promo", "total": "total"}, 200),
    ("registro", "La primera vez ponés tu nombre, tu DNI, tu número de celular y tu domicilio, ¡y queda guardado en tu teléfono!",
     {"nombre": "nombre", "dni": "dni", "numero": "celular", "domicilio": "domicilio", "guardado": "guardado"}, 160),
    ("envio", "Elegí cómo pagás: efectivo, dólares, transferencia o Mercado Pago. Lo enviás al negocio, ¡y te avisamos por guásap apenas esté listo!",
     {"pagas": "pagos", "dolares": "dolares", "envias": "toque", "guasap": "mensaje", "listo": "listo"}, 200),
    ("pedidos", "Del otro lado, el negocio recibe tu pedido en a ge ele: el ticket, con todos tus datos. ¡Un toque y queda listo!",
     {"recibe": "llega", "ticket": "ticket", "datos": "datos", "toque": "toque"}, 200),
    ("ofertas", "¡Ofertas todas las semanas! Y precios por cantidad, que el ticket aplica solo.",
     {"ofertas": "afiches", "cantidad": "etiquetas"}, 160),
    ("navidad", "¡Y para estas fiestas, llegaron las promos de Navidad! Con pan de miga, fiambres y queso, desde diecisiete mil novecientos noventa pesos.",
     {"fiestas": "titulo", "promos": "combos", "pan": "pan", "desde": "precio"}, 220),
    ("verduras", "¡Todos los jueves llegan frutas y verduras frescas! Y las aprovechás toda la semana, hasta el próximo jueves.",
     {"todos": "jueves", "frutas": "frutas", "semana": "semana", "proximo": "proximo"}, 200),
    ("bebidas", "¡Y las bebidas, bien heladas! Pasalas con el dedo, tocá la que más te guste, ¡y mirá su precio de cerquita!",
     {"bebidas": "titulo", "pasalas": "desliza", "toca": "toque", "precio": "precio"}, 200),
    ("helados", "¡Y para el calor, llegaron los helados! Girá la bandeja con el dedo, elegí tu balde de tres sabores, ¡y sumalo al ticket!",
     {"helados": "titulo", "gira": "gira", "sabores": "sabores", "sumalo": "agregar"}, 200),
    ("temas", "¿De día o de noche? ¡Como más te guste! Y en cada fecha especial, ¡la página se viste de fiesta!",
     {"dia": "dia", "noche": "noche", "fecha": "fecha", "fiesta": "fiesta"}, 200),
    ("negocio", "Desde su panel, el negocio cambia precios y ofertas al toque, ¡y sube fotos que se recortan solas y aparecen en tres dimensiones!",
     {"panel": "panel", "precios": "precios", "fotos": "fotos", "recortan": "recorte", "dimensiones": "tres"}, 240),
    ("opiniones", "¿Qué te pareció? ¡Dejanos tu opinión con estrellas, y contanos qué te gustó y qué podemos mejorar!",
     {"parecio": "pregunta", "estrellas": "estrellas", "gusto": "gusto", "mejorar": "mejorar"}, 200),
    ("ubicacion", "¡Te esperamos en Las Catitas, en Emilio Civit noventa y tres, y en La Dormida, en Remo Falsiani cincuenta y cinco!",
     {"catitas": "pinA", "dormida": "pinB"}, 160),
    ("cierre", "San Benito, tu mejor elección. ¡Entrá ya a san benito web punto nétlifai punto app!",
     {"san": "letras", "eleccion": "eslogan", "entra": "cta", "web": "url"}, 270),
]


def norm(s):
    s = unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s)


def sintetizar(voz, texto, ruta):
    from piper import SynthesisConfig

    # Se sintetiza un poco más lenta y después se acelera como una cinta: sube el tono SEMITONOS
    # y el ritmo final queda en LARGO (más ágil que una lectura)
    factor = 2 ** (SEMITONOS / 12)
    with wave.open(ruta, "wb") as w:
        voz.synthesize_wav(texto, w, syn_config=SynthesisConfig(length_scale=LARGO * factor, noise_scale=RUIDO, noise_w_scale=RUIDO_W))
    with wave.open(ruta) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
    x = resample_poly(x, 1000, round(1000 * factor)).astype(np.float32)
    # Recorta silencios de los extremos (para que la palabra caiga justo donde se calcula)
    activo = np.where(np.abs(x) > 0.01)[0]
    x = x[max(0, activo[0] - int(0.02 * sr)): activo[-1] + int(0.08 * sr)]
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return x, sr


def animo(x, sr):
    """cuánto 'canta' la frase: desvío de la altura de la voz en semitonos (más = más alegre y viva)"""
    x16 = resample_poly(x, 16000, sr).astype(np.float32)
    marco, paso = 640, 160
    alturas = []
    umbral = 0.25 * np.sqrt(np.mean(x16**2))
    for i in range(0, len(x16) - marco, paso):
        v = x16[i : i + marco]
        if np.sqrt(np.mean(v**2)) < umbral:
            continue
        v = v - v.mean()
        ac = np.correlate(v, v, "full")[marco - 1 :]
        if ac[0] <= 0:
            continue
        ac = ac / ac[0]
        lag = 40 + int(np.argmax(ac[40:200]))  # entre 80 y 400 Hz
        if ac[lag] > 0.55:
            alturas.append(12 * np.log2(16000 / lag))
    return float(np.std(alturas)) if len(alturas) > 10 else 0.0


def palabras_con_tiempo(modelo, x, sr):
    x16 = resample_poly(x, 16000, sr).astype(np.float32)
    segs, _ = modelo.transcribe(x16, language="es", word_timestamps=True)
    lista = [(norm(w.word), w.start, w.end) for s in segs for w in s.words]
    return [p for p in lista if p[0]]


def ubicar(texto, palabras, clave, dur):
    """tiempo (s) en que se dice `clave`: por alineación con lo que oyó Whisper o, si no la oyó, por posición"""
    tokens = [norm(t) for t in texto.split()]
    tokens = [t for t in tokens if t]
    oidas = [p[0] for p in palabras]
    idx = next((i for i, t in enumerate(tokens) if t.startswith(clave)), None)
    if idx is None:
        raise ValueError(f"'{clave}' no está en: {texto}")
    m = difflib.SequenceMatcher(a=tokens, b=oidas, autojunk=False)
    for a, b, n in m.get_matching_blocks():
        if a <= idx < a + n:
            return palabras[b + idx - a][1], "oida"
    # Interpola entre las palabras alineadas vecinas
    antes = [(a + n - 1, b + n - 1) for a, b, n in m.get_matching_blocks() if n and a + n - 1 < idx]
    despues = [(a, b) for a, b, n in m.get_matching_blocks() if n and a > idx]
    if antes and despues:
        (ia, ba), (id_, bd) = antes[-1], despues[0]
        ta, td = palabras[ba][1], palabras[bd][1]
        return ta + (td - ta) * (idx - ia) / max(1, id_ - ia), "interpolada"
    return dur * idx / max(1, len(tokens)), "proporcional"


# En pantalla, los números van en cifras y las marcas como se escriben (la voz los dice en palabras)
EN_PANTALLA = [
    (["diecisiete", "mil", "novecientos", "noventa", "pesos"], "$17.990"),
    (["noventa", "y", "tres"], "93"),
    (["cincuenta", "y", "cinco"], "55"),
    (["quince"], "15"),
    (["dieciseis"], "16"),
    (["tres", "sabores"], "3 sabores"),
    (["guasap"], "WhatsApp"),
    (["de", "ene", "i"], "DNI"),
    (["a", "ge", "ele"], "AGL"),
    (["san", "benito", "web", "punto", "netlifai", "punto", "app"], "san-benito-web.netlify.app"),
]


def tiempos_palabras(texto, palabras, dur):
    """(inicio, fin) en segundos de cada palabra del guion, alineada con lo que oyó Whisper"""
    crudos = texto.split()
    tokens = [norm(t) for t in crudos]
    oidas = [p[0] for p in palabras]
    t0 = [None] * len(tokens)
    t1 = [None] * len(tokens)
    m = difflib.SequenceMatcher(a=tokens, b=oidas, autojunk=False)
    for a, b, n in m.get_matching_blocks():
        for k in range(n):
            t0[a + k], t1[a + k] = palabras[b + k][1], palabras[b + k][2]
    # las que Whisper no oyó igual: se reparten entre las vecinas
    conocidos = [i for i in range(len(tokens)) if t0[i] is not None]
    for i in range(len(tokens)):
        if t0[i] is not None:
            continue
        antes = max([j for j in conocidos if j < i], default=None)
        despues = min([j for j in conocidos if j > i], default=None)
        ta = t1[antes] if antes is not None else 0.0
        td = t0[despues] if despues is not None else dur
        ia = antes if antes is not None else -1
        id_ = despues if despues is not None else len(tokens)
        paso = (td - ta) / (id_ - ia)
        t0[i] = ta + paso * (i - ia - 1) + paso * 0.1
        t1[i] = ta + paso * (i - ia)
    return crudos, t0, t1


def subtitulos_de(texto, palabras, dur, desde_voz):
    """Páginas de subtítulos (hasta 4 palabras, se cortan en la puntuación) con el cuadro de cada palabra"""
    crudos, t0, t1 = tiempos_palabras(texto, palabras, dur)
    # reemplazos para la pantalla (números en cifras, marcas)
    items = []
    i = 0
    while i < len(crudos):
        for frase, cifra in EN_PANTALLA:
            n = len(frase)
            if [norm(x) for x in crudos[i:i + n]] == frase:
                final = crudos[i + n - 1]
                signos = "".join(c for c in final if c in ",.!?¡¿")
                inicio = "".join(c for c in crudos[i] if c in "¡¿")
                items.append((inicio + cifra + signos.replace("¡", "").replace("¿", ""), t0[i], t1[i + n - 1]))
                i += n
                break
        else:
            items.append((crudos[i], t0[i], t1[i]))
            i += 1
    # Páginas: se corta en la puntuación (o en una pausa); una frase larga se parte en partes parejas
    # de hasta 5 palabras, así nunca queda una palabra suelta
    frases, actual = [], []
    for k, (txt, a, b) in enumerate(items):
        actual.append({"t": txt, "d": desde_voz + round(a * FPS), "h": desde_voz + round(b * FPS)})
        pausa = k + 1 < len(items) and items[k + 1][1] - b > 0.35
        if txt[-1] in ",.!?" or pausa:
            frases.append(actual)
            actual = []
    if actual:
        frases.append(actual)
    paginas = []
    for fr in frases:
        partes = -(-len(fr) // 5)
        largo = -(-len(fr) // partes)
        paginas += [fr[i:i + largo] for i in range(0, len(fr), largo)]
    return paginas


def escribir_srt(subs, ruta):
    """Subtítulos en .srt (para subir el video a redes con los subtítulos aparte)"""
    def tc(cuadro):
        ms = round(cuadro / FPS * 1000)
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        for i, p in enumerate(subs, 1):
            f.write(f"{i}\n{tc(p['desde'])} --> {tc(p['hasta'])}\n{' '.join(w['t'] for w in p['palabras'])}\n\n")


def cargar_grabada(carpeta, numero, nombre, sr=48000):
    """la frase grabada por la persona: mono, sin silencios en los extremos"""
    import glob
    import subprocess

    candidatos = sorted(glob.glob(os.path.join(carpeta, f"{numero:02d}-{nombre}.*"))) or sorted(glob.glob(os.path.join(carpeta, f"*{nombre}*")))
    if not candidatos:
        raise SystemExit(f"Falta la grabación de «{nombre}» (por ejemplo {numero:02d}-{nombre}.wav) en {carpeta}")
    crudo = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", candidatos[0], "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(crudo, "<f4").astype(np.float32)
    x = x / max(1e-6, np.abs(x).max()) * 0.9
    activo = np.where(np.abs(x) > 0.02)[0]
    return x[max(0, activo[0] - int(0.03 * sr)): activo[-1] + int(0.1 * sr)], sr


def main():
    from faster_whisper import WhisperModel

    grabada = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == "--grabada" else None
    os.makedirs(SALIDA, exist_ok=True)
    if not grabada:
        from piper import PiperVoice

        voz = PiperVoice.load(sys.argv[1])
    oido = WhisperModel("small", device="cpu", compute_type="int8")
    escenas, momentos, pistas, subtitulos = {}, {}, [], []
    desde = 0
    for numero, (nombre, texto, claves, minimo) in enumerate(GUION, 1):
        ruta = os.path.join(SALIDA, f"{nombre}.wav")
        # Piper varía en cada toma: se hacen varias; entre las que mejor se entienden (hasta 0.02
        # por debajo de la mejor), queda la de entonación más viva. Con voz grabada, una sola: la de la persona
        esperado = [norm(t) for t in texto.split() if norm(t)]
        tomas = []
        solo = [e for e in os.environ.get("SOLO", "").split(",") if e]
        reusar = not grabada and solo and nombre not in solo and os.path.exists(ruta)
        if reusar:
            with wave.open(ruta) as w:
                sr = w.getframerate()
                x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
            palabras = palabras_con_tiempo(oido, x, sr)
            parecido = difflib.SequenceMatcher(a=esperado, b=[p[0] for p in palabras], autojunk=False).ratio()
            tomas.append((parecido, animo(x, sr), x.copy(), sr, palabras))
        elif grabada:
            x, sr = cargar_grabada(grabada, numero, nombre)
            palabras = palabras_con_tiempo(oido, x, sr)
            parecido = difflib.SequenceMatcher(a=esperado, b=[p[0] for p in palabras], autojunk=False).ratio()
            tomas.append((parecido, animo(x, sr), x.copy(), sr, palabras))
        for toma in range(0 if (grabada or reusar) else TOMAS):
            x, sr = sintetizar(voz, texto, ruta)
            palabras = palabras_con_tiempo(oido, x, sr)
            parecido = difflib.SequenceMatcher(a=esperado, b=[p[0] for p in palabras], autojunk=False).ratio()
            tomas.append((parecido, animo(x, sr), x.copy(), sr, palabras))
        tope = max(t[0] for t in tomas)
        parecido, vida, x, sr, palabras = max((t for t in tomas if t[0] >= tope - 0.02), key=lambda t: t[1])
        print(f"   ({nombre}: tomas {[f'{t[0]:.2f}/{t[1]:.1f}' for t in tomas]} → {parecido:.2f}/{vida:.1f})")
        with wave.open(ruta, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
        dur = len(x) / sr
        oyo = " ".join(p[0] for p in palabras) + f"   (parecido {parecido:.2f})"
        cues = {}
        for clave, momento in claves.items():
            t, como = ubicar(texto, palabras, clave, dur)
            cues[momento] = round((ANTES + t) * FPS)
            if como != "oida":
                print(f"   ({nombre}: '{clave}' {como})")
        largo = max(minimo, round((ANTES + dur + DESPUES) * FPS))
        largo = int(np.ceil(largo / MEDIO_COMPAS) * MEDIO_COMPAS)
        escenas[nombre] = {"desde": desde, "dur": largo}
        momentos[nombre] = cues
        pistas.append({"escena": nombre, "archivo": f"{nombre}.wav", "desde": desde + round(ANTES * FPS), "dur": round(dur * FPS)})
        subtitulos += subtitulos_de(texto, palabras, dur, desde + round(ANTES * FPS))
        print(f"{nombre:10} {dur:5.2f} s  escena {largo} cuadros  claves {cues}\n           oído: {oyo}")
        desde += largo
    previa = json.load(open(LINEA)) if os.path.exists(LINEA) else {}
    linea = {
        "fps": FPS,
        "compas": 80,
        "duracion": desde + 30,
        "solape": SOLAPE,
        "escenas": escenas,
        "momentos": momentos,
        "voz": pistas,
        "subtitulos": [{"desde": p[0]["d"] - 3, "hasta": p[-1]["h"] + 10, "palabras": p} for p in subtitulos],
        "guion": {n: t for n, t, _, _ in GUION},
    }
    # el cierre se queda unos cuadros más en negro al final
    linea["escenas"]["cierre"]["dur"] += 30
    # cada página dura hasta que empieza la siguiente (o un poco después de la última palabra)
    subs = linea["subtitulos"]
    for a, b in zip(subs, subs[1:]):
        a["hasta"] = min(max(a["hasta"], a["desde"] + 24), b["desde"])
    json.dump(linea, open(LINEA, "w"), ensure_ascii=False, indent=2)
    escribir_srt(subs, os.path.join(AQUI, "..", "out", "sanbenito", "subtitulos_es.srt"))
    print("duración total", linea["duracion"] / FPS, "s (antes", previa.get("duracion", 0) / FPS, "s)")


if __name__ == "__main__":
    main()
