#!/usr/bin/env bash
# Renderiza los 10 clips del apartado «Promos de Navidad» (5 combos × compu y celu) y saca,
# de cada uno, el primer cuadro (tabla vacía) y el último (combo armado) como WebP.
# Resultado en out/navidad/web: n{combo}-{h|v}.mp4, n{combo}-{h|v}-inicio.webp, n{combo}-{h|v}-fin.webp
set -euo pipefail
cd "$(dirname "$0")/.."
SAL=out/navidad; WEB=$SAL/web; mkdir -p "$WEB"
for combo in ${COMBOS:-1 2 3 4 5}; do
  for f in ${FORMATOS:-h v}; do
    comp=$([ "$f" = h ] && echo NavidadHorizontal || echo NavidadVertical)
    crudo="$SAL/n$combo-$f-crudo.mp4"
    npx remotion render src/index.ts "$comp" "$crudo" --props="{\"combo\":$combo}" --codec=h264 --crf=14 --log=error
    # Para la web: H.264 compatible con todos los teléfonos, sin audio, arranque rápido
    ffmpeg -v error -y -i "$crudo" -an -c:v libx264 -preset slow -crf 23 -tune grain -pix_fmt yuv420p -profile:v high -movflags +faststart "$WEB/n$combo-$f.mp4"
    ffmpeg -v error -y -i "$crudo" -frames:v 1 -c:v libwebp -quality 82 "$WEB/n$combo-$f-inicio.webp"
    ffmpeg -v error -y -sseof -0.05 -i "$crudo" -frames:v 1 -update 1 -c:v libwebp -quality 85 "$WEB/n$combo-$f-fin.webp"
    echo "listo n$combo-$f: $(du -h "$WEB/n$combo-$f.mp4" | cut -f1)"
  done
done
