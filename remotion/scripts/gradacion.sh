#!/bin/sh
# Gradación de color final del video de San Benito ("lapislázuli y oro").
# Sombras apenas frías (azul de la piedra), luces doradas, curva en S suave, un poco más de
# saturación, viñeta y grano fino de película. El audio se copia tal cual.
# Uso: sh scripts/gradacion.sh entrada.mp4 salida.mp4
set -e
ENTRADA="$1"
SALIDA="$2"
ffmpeg -y -loglevel error -i "$ENTRADA" -vf "\
colorbalance=rs=-0.025:gs=-0.005:bs=0.035:rm=0.0:gm=0.0:bm=-0.01:rh=0.035:gh=0.018:bh=-0.03,\
curves=master='0/0.015 0.25/0.225 0.5/0.5 0.75/0.775 1/0.985',\
eq=saturation=1.06:contrast=1.02,\
vignette=angle=PI/6:mode=forward,\
noise=alls=3:allf=t" \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a copy -movflags +faststart "$SALIDA"
