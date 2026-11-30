# Estira la música original (24 compases, 65 s) hasta el largo del video, repitiendo compases
# enteros del medio (13-18): así no se corta ninguna frase y la cadencia final (compases 22-24)
# cae en la escena de cierre. Uniones con fundido cruzado de 40 ms.
import json
import os
import numpy as np
from dsp import SR, ns, read_wav, write_wav

AQUI = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(AQUI, "..", "src", "sanbenito", "linea.json")))
COMPAS = 4 * 60.0 / 90.0
largo = L["duracion"] / L["fps"]
musica, _ = read_wav(os.path.join(AQUI, "musica.wav"))
n = ns(COMPAS)
extra = int(round((largo - musica.shape[1] / SR) / COMPAS))
extra = max(0, min(10, extra))
desde, hasta = 12 * n, 18 * n  # compases 13 a 18
# se repiten los compases 13 a 18 (y otra vez desde el 13 si hace falta más)
bloque = musica[:, desde:hasta]
repetido = np.concatenate([bloque] * (extra // 6 + 1), axis=1)[:, : extra * n]
cruce = ns(0.04)
rampa = np.linspace(0, 1, cruce)


def unir(a, b):
    """a + b con fundido cruzado corto en la unión"""
    a = a.copy()
    b = b.copy()
    a[:, -cruce:] = a[:, -cruce:] * (1 - rampa) + b[:, :cruce] * rampa
    return np.concatenate([a, b[:, cruce:]], axis=1)


partes = musica[:, :hasta]
if extra:
    partes = unir(partes, repetido)
partes = unir(partes, musica[:, hasta:])
total = ns(largo)
partes = partes[:, :total]
if partes.shape[1] < total:
    partes = np.pad(partes, ((0, 0), (0, total - partes.shape[1])))
# fundido final de 1,2 s
f = ns(1.2)
partes[:, -f:] *= np.linspace(1, 0, f) ** 2
write_wav(os.path.join(AQUI, "musica.wav"), partes)
print(f"música {partes.shape[1] / SR:.2f} s (+{extra} compases, final en {((21 + extra) * COMPAS):.1f} s)")
