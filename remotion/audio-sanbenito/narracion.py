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
ANTES = 0.55  # segundos desde el corte hasta que empieza a hablar
DESPUES = 0.75
TOMAS = 5

# (escena, texto para la voz, palabras clave -> nombre del momento, mínimo de cuadros para la imagen)
GUION = [
    ("apertura", "Bienvenidos a San Benito. Tu mejor elección, ahora también en internet.",
     {"san": "letras", "mejor": "eslogan", "internet": "internet"}, 160),
    ("carrusel", "Todo el almacén en tres dimensiones, como si lo tuvieras en la mano.",
     {"todo": "titulo", "dimensiones": "tres", "mano": "mano"}, 160),
    ("catalogo", "Ciento setenta y siete productos, en quince pasillos, del almacén a la perfumería.",
     {"ciento": "contador", "pasillos": "pasillos", "almacen": "primero", "perfumeria": "ultimo"}, 200),
    ("buscar", "Buscá lo que necesitás, y agregalo al ticket con un solo toque.",
     {"busca": "busca", "agregalo": "toque1", "toque": "toque2"}, 160),
    ("ticket", "El ticket se arma solo, con las promociones aplicadas y el total al instante.",
     {"ticket": "imprime", "promociones": "promo", "total": "total"}, 200),
    ("registro", "La primera vez, completás tu nombre, tu número de celular y tu domicilio. Se guarda en tu teléfono.",
     {"nombre": "nombre", "numero": "celular", "domicilio": "domicilio", "guarda": "guardado"}, 160),
    ("envio", "Lo enviás al negocio, y te avisamos por guásap cuando está listo para retirar.",
     {"envias": "toque", "guasap": "mensaje", "listo": "listo"}, 160),
    ("ofertas", "Las ofertas de la semana, y precios por cantidad que el ticket aplica solo.",
     {"ofertas": "afiches", "cantidad": "etiquetas"}, 160),
    ("temas", "De día o de noche, a tu gusto. Y en cada fecha especial, la página se viste de fiesta.",
     {"dia": "dia", "noche": "noche", "fecha": "fecha", "fiesta": "fiesta"}, 200),
    ("negocio", "Desde su panel, el negocio actualiza precios y ofertas, y sube fotos nuevas que se recortan solas y aparecen en tres dimensiones.",
     {"panel": "panel", "precios": "precios", "fotos": "fotos", "recortan": "recorte", "dimensiones": "tres"}, 240),
    ("ubicacion", "Te esperamos en Las Catitas, en Emilio Civit noventa y tres, y en La Dormida, en Remo Falsiani cincuenta y cinco.",
     {"catitas": "pinA", "dormida": "pinB"}, 160),
    ("cierre", "San Benito. Tu mejor elección.",
     {"san": "letras", "eleccion": "eslogan"}, 240),
]


def norm(s):
    s = unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s)


def sintetizar(voz, texto, ruta):
    from piper import SynthesisConfig

    with wave.open(ruta, "wb") as w:
        voz.synthesize_wav(texto, w, syn_config=SynthesisConfig(length_scale=1.2, noise_scale=0.45, noise_w_scale=0.5))
    with wave.open(ruta) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
    # Recorta silencios de los extremos (para que la palabra caiga justo donde se calcula)
    activo = np.where(np.abs(x) > 0.01)[0]
    x = x[max(0, activo[0] - int(0.02 * sr)): activo[-1] + int(0.08 * sr)]
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return x, sr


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
        # Piper varía un poco en cada toma: se hacen varias y queda la que mejor se entiende
        esperado = [norm(t) for t in texto.split() if norm(t)]
        mejor = None
        for toma in range(TOMAS):
            x, sr = sintetizar(voz, texto, ruta)
            palabras = palabras_con_tiempo(oido, x, sr)
            parecido = difflib.SequenceMatcher(a=esperado, b=[p[0] for p in palabras], autojunk=False).ratio()
            if mejor is None or parecido > mejor[0]:
                mejor = (parecido, x.copy(), sr, palabras)
        parecido, x, sr, palabras = mejor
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
