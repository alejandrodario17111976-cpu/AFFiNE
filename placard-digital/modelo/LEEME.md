# Modelo que le quita el fondo a las fotos

Dos archivos pesados (15 MB) quedan afuera del repositorio. Ya están en la página creada en Claude.
Para usar esta carpeta en otro lugar, poné acá:

- `ort-wasm-simd.wasm`: del paquete de npm `onnxruntime-web` versión 1.17.3, carpeta `dist` (licencia MIT).
- `u2netp.onnx`: modelo U²-Net liviano, de las descargas del proyecto `rembg` (licencia Apache 2.0).

Sin esos archivos la página anda igual: separa la prenda del fondo por color, con menos precisión.
