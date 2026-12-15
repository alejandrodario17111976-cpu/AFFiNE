# Remotion video

<p align="center">
  <a href="https://github.com/remotion-dev/logo">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://github.com/remotion-dev/logo/raw/main/animated-logo-banner-dark.apng">
      <img alt="Animated Remotion Logo" src="https://github.com/remotion-dev/logo/raw/main/animated-logo-banner-light.gif">
    </picture>
  </a>
</p>

Welcome to your Remotion project!

## Commands

**Install Dependencies**

```console
npm i --loglevel=error
```

**Start Preview**

```console
npm run dev
```

**Render video**

```console
npx remotion render
```

**Upgrade Remotion**

```console
npx remotion upgrade
```

## Docs

Get started with Remotion by reading the [fundamentals page](https://www.remotion.dev/docs/the-fundamentals).

## Help

We provide help on our [Discord server](https://discord.gg/6VzzNDwUwV).

## Issues

Found an issue with Remotion? [File an issue here](https://github.com/remotion-dev/remotion/issues/new).

## License

Note that for some entities a company license is needed. [Read the terms here](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).

## Video de presentación de San Benito

Dos versiones con la misma estética del sitio (lapislázuli, oro, carmesí y marfil): `SanBenitoHorizontal` (1920×1080) y `SanBenitoVertical` (1080×1920), unos 134 s a 30 fps, con voz en off.

- Escenas en `src/sanbenito/`: apertura, mostrador 3D, catálogo, buscar y agregar, ticket, registro con domicilio, envío y aviso de "listo", ofertas, frutas y verduras, la vitrina de bebidas (se desliza y se toca una para ver su detalle), los helados (la bandeja de Mundo Helado filmada cuadro por cuadro: gira sola, el dedo la arrastra y el balde se suma al ticket), los combos de Navidad (con un pino, bastones, un regalo y un copo dorado que giran en 3D: modelos gratis de Adobe Stock en `public/sanbenito/3d`, ver `san-benito/scripts/adornos-3d/adobe-stock`), modo claro/oscuro y fechas especiales, el panel AGL (foto nueva que se recorta sola y se vuelve 3D), ubicación y cierre.
- Celular y notebook realistas (`piezas.tsx`): marco de titanio, botones, isla, barra de estado, reflejo que sigue el giro, sombra en el piso; notebook de aluminio con bisel y cámara.
- Los cinco recursos de animación: títulos que se revelan desde una máscara; movimientos encadenados (lo que entra empuja a lo que estaba, `empuje`); la cámara sigue lo importante (`Camara` y los `focos` de cada pantalla) mientras los títulos quedan fijos; un objeto se transforma para presentar la escena siguiente (el ticket se vuelve la ficha de datos y la ficha el celular, la notebook clara se vuelve oscura, la foto se vuelve un sólido 3D); y cada cosa entra cuando la voz la nombra.
- Voz en off (`audio-sanbenito/narracion.py`): Piper con la voz es_AR "daniela"; se hacen 5 tomas de cada frase y queda la que Whisper entiende mejor, y Whisper marca en qué cuadro se dice cada palabra clave. Con eso escribe `linea.json` (duración de cada escena en medios compases de la música y los `momentos` de cada entrada).
- Música original (`musica.py`, 24 compases) estirada en compases enteros hasta el largo del video (`extender.py`); mezcla con voz, efectos y la música que baja cuando habla la voz (`mezcla.py`), -14 LUFS y -1 dBTP.

```bash
bash scripts/preparar-recursos.sh      # copia fotos, sonidos y fuentes del sitio
node scripts/capturas.mjs http://localhost:3105 <clave-admin> <foto-de-producto.jpg>   # capturas del sitio (con datos de prueba)
node scripts/capturas-bebidas.mjs http://localhost:8765/index.html   # la vitrina de bebidas (vista previa servida desde san-benito/vista-previa/dist)
node scripts/capturas-helados.mjs http://localhost:8765/index.html   # los helados: toma de 30 cuadros por segundo con reloj falso (Playwright clock), según los momentos de linea.json
cd audio-sanbenito && python3 narracion.py <modelo es_AR-daniela-high.onnx> && python3 musica.py && python3 extender.py && python3 mezcla.py && cd ..
npx remotion render src/index.ts SanBenitoHorizontal out/sanbenito/SanBenitoHorizontal.mp4 --props='{"conAudio":true}' --codec=h264 --crf=17 --gl=swangle --concurrency=1
npx remotion render src/index.ts SanBenitoVertical out/sanbenito/SanBenitoVertical.mp4 --props='{"conAudio":true}' --codec=h264 --crf=17 --gl=swangle --concurrency=1
```

Versión con transiciones de cine (fuga de luz cálida y zoom con desenfoque, del [claude-code-video-toolkit](https://github.com/digitalsamba/claude-code-video-toolkit), MIT, con los criterios del skill motion-design de LottieFiles): agregar `"transiciones":"cine"` en `--props` y renderizar a `out/sanbenito/SanBenito*-cine.mp4`. Mismos tiempos de voz y música que la versión clásica.

Siempre con `--concurrency=1`: con varios procesos a la vez, Chromium (con `swangle`, sin placa de video) a veces saca la captura antes de terminar de dibujar y quedan cuadros sueltos rotos (falta el teléfono, fotos a medias, la escena 3D en mosaico) que se ven como un video dañado. `python3 scripts/control.py <video> <carpeta>` los busca ("CUADROS ROTOS").

Para sumar teléfono, WhatsApp o redes al cierre, agregalos en `Cierre` (`src/sanbenito/escenas/Escenas.tsx`) y volvé a renderizar.

## Promos de Navidad (combos que se arman solos)

Clips cortos (4,24 s, 25 cps) para el apartado «Promos de Navidad» de la tienda: sobre una tabla caen
el pan de miga, el fiambre y el queso, una ramita de perejil y otra de acebo, y un estallido de
chispas doradas lo termina; en la compu la tabla se corre a la derecha (el texto va a la izquierda).

- Composición: `src/navidad/ArmadoNavidad.tsx` (`NavidadHorizontal` 1920×1080 y `NavidadVertical`
  1080×1440, prop `combo` 1–5; qué lleva cada combo está en `COMBOS`).
- Ingredientes: `public/navidad/*.webp`, fotos ilustrativas generadas con Figma y recortadas.
- Modo claro y oscuro: prop `tema` (`oscuro` fondo azul noche, `claro` fondo crema); los archivos
  del modo claro llevan `-claro`.
- Render: `./scripts/navidad.sh` (o `COMBOS="2 3" FORMATOS=h TEMAS=claro ./scripts/navidad.sh`). Deja
  en `out/navidad/web` el MP4 para la web y el primer y último cuadro en WebP; se copian a
  `san-benito/public/navidad`.
