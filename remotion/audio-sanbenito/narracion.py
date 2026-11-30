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
    ("catalogo", "¡Ciento setenta y siete productos, en quince pasillos, del almacén a la perfumería!",
     {"ciento": "contador", "pasillos": "pasillos", "almacen": "primero", "perfumeria": "ultimo"}, 200),
    ("buscar", "Buscá lo que necesitás, ¡y agregalo al ticket con un solo toque!",
     {"busca": "busca", "agregalo": "toque1", "toque": "toque2"}, 160),
    ("ticket", "¡Y el ticket se arma solito! Con las promociones aplicadas y el total al instante.",
     {"ticket": "imprime", "promociones": "promo", "total": "total"}, 200),
    ("registro", "La primera vez ponés tu nombre, tu número de celular y tu domicilio, ¡y queda guardado en tu teléfono!",
     {"nombre": "nombre", "numero": "celular", "domicilio": "domicilio", "guardado": "guardado"}, 160),
    ("envio", "Lo enviás al negocio, ¡y te avisamos por guásap apenas esté listo para retirar!",
     {"envias": "toque", "guasap": "mensaje", "listo": "listo"}, 160),
    ("ofertas", "¡Ofertas todas las semanas! Y precios por cantidad, que el ticket aplica solo.",
     {"ofertas": "afiches", "cantidad": "etiquetas"}, 160),
    ("temas", "¿De día o de noche? ¡Como más te guste! Y en cada fecha especial, ¡la página se viste de fiesta!",
     {"dia": "dia", "noche": "noche", "fecha": "fecha", "fiesta": "fiesta"}, 200),
    ("negocio", "Desde su panel, el negocio cambia precios y ofertas al toque, ¡y sube fotos que se recortan solas y aparecen en tres dimensiones!",
     {"panel": "panel", "precios": "precios", "fotos": "fotos", "recortan": "recorte", "dimensiones": "tres"}, 240),
    ("ubicacion", "¡Te esperamos en Las Catitas, en Emilio Civit noventa y tres, y en La Dormida, en Remo Falsiani cincuenta y cinco!",
     {"catitas": "pinA", "dormida": "pinB"}, 160),
    ("cierre", "San Benito, tu mejor elección. ¡Entrá ya y conocé la nueva página!",
     {"san": "letras", "eleccion": "eslogan", "entra": "cta"}, 240),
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


def main():
    from faster_whisper import WhisperModel
    from piper import PiperVoice

    os.makedirs(SALIDA, exist_ok=True)
    voz = PiperVoice.load(sys.argv[1])
    oido = WhisperModel("small", device="cpu", compute_type="int8")
    escenas, momentos, pistas = {}, {}, []
    desde = 0
    for nombre, texto, claves, minimo in GUION:
        ruta = os.path.join(SALIDA, f"{nombre}.wav")
        # Piper varía en cada toma: se hacen varias; entre las que mejor se entienden (hasta 0.02
        # por debajo de la mejor), queda la de entonación más viva
        esperado = [norm(t) for t in texto.split() if norm(t)]
        tomas = []
        for toma in range(TOMAS):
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
        "guion": {n: t for n, t, _, _ in GUION},
    }
    # el cierre se queda unos cuadros más en negro al final
    linea["escenas"]["cierre"]["dur"] += 30
    json.dump(linea, open(LINEA, "w"), ensure_ascii=False, indent=2)
    print("duración total", linea["duracion"] / FPS, "s (antes", previa.get("duracion", 0) / FPS, "s)")


if __name__ == "__main__":
    main()
