---
name: react-bits
description: Animated React components from React Bits (DavidHDev/react-bits) - text animations (SplitText, BlurText, ShinyText, CountUp, ScrollVelocity...), backgrounds (Aurora, Silk, Particles, Noise...), UI components (SpotlightCard, TiltedCard, Dock...) and micro-interactions (ClickSpark, Magnet...), each in JS/TS and CSS/Tailwind variants. Use when a page needs a polished animated element and copying a proven component beats writing one, or the user names React Bits or one of its components.
license: MIT + Commons Clause (see the repository's LICENSE.md)
---

# React Bits

The repository has no agent skill of its own; this one wraps its official agent guide (`reference.md`, copied from `public/llms.txt`).

## How to use a component

1. Find it in `reference.md` (categories: Text Animations, Animations, Components, Backgrounds, Micro).
2. Get the source:
   - CLI (needs reactbits.dev on the network): `npx shadcn@latest add https://reactbits.dev/r/<Component>-TS-TW`
   - Without that host: clone https://github.com/DavidHDev/react-bits and copy `src/ts-tailwind/<Category>/<Component>/` (or `ts-default` for plain CSS).
3. Install the component's dependencies (gsap, motion, three, ogl...) and adapt it to the project's design tokens: never ship the demo colours as is.
4. Respect `prefers-reduced-motion`, and keep heavy backgrounds (WebGL, canvas) off small phones or behind an IntersectionObserver.

License: MIT + Commons Clause. Components can be used in any project, including commercial sites; selling the components themselves is not allowed.
