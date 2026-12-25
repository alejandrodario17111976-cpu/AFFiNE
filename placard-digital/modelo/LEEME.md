# Modelos del recorte automático

Tres archivos pesados (19 MB) quedan afuera del repositorio. Ya están en la página creada en Claude.
Para usar esta carpeta en otro lugar, poné acá:

- `ort-wasm-simd.wasm`: del paquete de npm `onnxruntime-web` versión 1.17.3, carpeta `dist` (licencia MIT).
- `u2netp.onnx`: modelo U²-Net liviano, de las descargas del proyecto `rembg` (licencia Apache 2.0). Marca los bordes.
- `ropa.onnx`: en Hugging Face, `Xenova/segformer_b0_clothes`, archivo `onnx/model_quantized.onnx` (la ficha del modelo original, `mattmdjaga/segformer_b0_clothes`, indica licencia MIT). Distingue la tela de la piel, el pelo y el fondo.

Si falta `ropa.onnx`, la página saca el fondo pero no separa prendas ni saca a la persona.
Si faltan los tres, separa la prenda del fondo por color, con menos precisión.
