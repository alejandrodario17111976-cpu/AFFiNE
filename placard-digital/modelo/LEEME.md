# Modelos del recorte automático

Cinco archivos pesados (32 MB) quedan afuera del repositorio. Ya están en la página creada en Claude.
Para usar esta carpeta en otro lugar, poné acá:

- `ort-wasm-simd.wasm`: del paquete de npm `onnxruntime-web` versión 1.17.3, carpeta `dist` (licencia MIT).
- `ropa.onnx`: en Hugging Face, `Xenova/segformer_b0_clothes`, archivo `onnx/model_quantized.onnx` (la ficha del modelo original, `mattmdjaga/segformer_b0_clothes`, indica licencia MIT). Distingue la tela de la piel, el pelo y el fondo.
- `separa-mira.onnx` y `separa-marca.onnx`: SlimSAM-77 (licencia Apache 2.0), en Hugging Face `Xenova/slimsam-77-uniform`, carpeta `onnx`. Dibujan el contorno de cada prenda, también si están encimadas. El original mira fotos de 1024 px y es demasiado pesado para un celular: `achicar_slimsam.py` lo pasa a 512 px.
- `u2netp.onnx`: modelo U²-Net liviano, de las descargas del proyecto `rembg` (licencia Apache 2.0). Marca los bordes. Se baja solo cuando los otros dos no se ponen de acuerdo.

Si faltan los `separa-*.onnx`, la página recorta igual, pero no separa prendas encimadas y la ropa puesta sale peor.
Si falta `ropa.onnx`, saca el fondo pero no separa prendas ni saca a la persona.
Si faltan todos, separa la prenda del fondo por color, con menos precisión.
