"""Rehace separa-mira.onnx y separa-marca.onnx a partir de SlimSAM-77.

El modelo original mira fotos de 1024 px y en un celular no entra. Este script lo pasa a 512 px:
achica las posiciones aprendidas, deja fijas las de salida y comprime los pesos a 8 bits.

  pip install onnx onnxruntime numpy pillow
  python achicar_slimsam.py vision_encoder.onnx prompt_encoder_mask_decoder_quantized.onnx .
"""
import os, sys
import numpy as np, onnx
from onnx import numpy_helper as nh
from onnxruntime.quantization import QuantType, quantize_dynamic
from PIL import Image

LADO = 512
N, REL = LADO // 16, 2 * (LADO // 16) - 1


def cambiar(x, i, a):
    x.CopyFrom(nh.from_array(a, i))


def mira(entrada, salida):
    m = onnx.load(entrada); g = m.graph
    for i in g.initializer:
        a = nh.to_array(i)
        if i.name == 'vision_encoder.pos_embed':
            b = np.stack([np.asarray(Image.fromarray(a[0, :, :, c]).resize((N, N), Image.BICUBIC)) for c in range(a.shape[3])], -1)[None]
            cambiar(i, i.name, b.astype(a.dtype))
        elif i.data_type == 7 and a.tolist() == [1, 14, 127]:
            cambiar(i, i.name, np.array([1, 14, REL]))
    for x in g.node:
        if x.op_type == 'Constant':
            t = x.attribute[0].t; a = nh.to_array(t)
            if a.size < 20 and 127 in a.reshape(-1).tolist():
                b = a.copy(); b[b == 127] = REL; cambiar(t, t.name, b)
    for x in list(g.input) + list(g.output):
        for d in x.type.tensor_type.shape.dim:
            if d.dim_value in (1024, 64):
                d.dim_value = {1024: LADO, 64: N}[d.dim_value]
    del g.value_info[:]
    # posiciones de salida: misma fórmula que el original, calculadas una vez
    base = [nh.to_array(i) for i in g.initializer if list(i.dims) == [2, 128]]
    assert len(base) == 1
    c = (np.arange(N) + .5) / N; x, y = np.meshgrid(c, c)
    q = (2 * np.stack([x, y], -1) - 1) @ base[0] * 2 * np.pi
    fija = np.concatenate([np.sin(q), np.cos(q)], -1).transpose(2, 0, 1)[None].astype('float32')
    for x in g.node:
        for j, o in enumerate(x.output):
            if o == 'image_positional_embeddings':
                x.output[j] = 'posiciones_viejas'
    g.initializer.append(nh.from_array(fija, 'posiciones_fijas'))
    g.node.append(onnx.helper.make_node('Identity', ['posiciones_fijas'], ['image_positional_embeddings']))
    # afuera lo que quedó sin uso
    usa, vivos = {o.name for o in g.output}, []
    for x in reversed(g.node):
        if any(o in usa for o in x.output):
            vivos.append(x); usa.update(x.input)
    vivos.reverse(); del g.node[:]; g.node.extend(vivos)
    ini = [i for i in g.initializer if i.name in usa]; del g.initializer[:]; g.initializer.extend(ini)
    onnx.checker.check_model(m); tmp = salida + '.tmp'
    onnx.save(m, tmp); quantize_dynamic(tmp, salida, weight_type=QuantType.QUInt8); os.remove(tmp)


def marca(entrada, salida):
    m = onnx.load(entrada); g = m.graph
    for x in g.node:
        if x.op_type == 'Constant':
            t = x.attribute[0].t; a = nh.to_array(t)
            if a.dtype == np.int64 and a.size == 1 and a.item() == 64:
                cambiar(t, t.name, np.full(a.shape, N, a.dtype))
    for i in g.initializer:
        a = nh.to_array(i)
        if a.dtype == np.int64 and a.size < 9 and 64 in a.reshape(-1):
            b = a.copy(); b[b == 64] = N; cambiar(i, i.name, b)
    for x in list(g.input) + list(g.output):
        ds = x.type.tensor_type.shape.dim
        for j, d in enumerate(ds):
            if d.dim_value in (64, 256) and j >= len(ds) - 2:
                d.dim_value = N * (d.dim_value // 64)
    del g.value_info[:]; onnx.save(m, salida)


if __name__ == '__main__':
    mira(sys.argv[1], os.path.join(sys.argv[3], 'separa-mira.onnx'))
    marca(sys.argv[2], os.path.join(sys.argv[3], 'separa-marca.onnx'))
