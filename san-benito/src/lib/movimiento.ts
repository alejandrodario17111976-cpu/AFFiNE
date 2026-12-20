/*
 * Los 5 principios de animación de la tienda (los pidió el dueño el 20/12). Todo dura entre 200 y
 * 500 ms y se apaga con «reducir movimiento».
 *
 *  1. Curva: las entradas usan cubic-bezier(0.22, 1, 0.36, 1) (la misma de --curva en el CSS);
 *     nunca lineal.
 *  2. Escalonado: tarjetas y renglones entran uno detrás de otro, con 60 ms entre cada uno.
 *  3. Anticipación: al apretar un botón se achica a 0,96 en 80 ms antes de la acción.
 *  4. Seguimiento: cuando un panel frena, lo de adentro sigue 8 px y se acomoda en 200 ms.
 *  5. Rebote: ventanas y avisos crecen hasta 1,04 y se asientan en 1 con un resorte
 *     (rigidez 300, amortiguación 20).
 */

export const CURVA_ENTRADA = [0.22, 1, 0.36, 1] as const;

/** Entre una tarjeta (o renglón) y la siguiente. */
export const ESCALONADO = 0.06;

/** Al apretar: whileTap de los botones con movimiento. */
export const PRESION = { scale: 0.96, transition: { duration: 0.08, ease: CURVA_ENTRADA } } as const;

/** El resorte del rebote. */
export const REBOTE = { type: "spring", stiffness: 300, damping: 20 } as const;

/**
 * Entrada con rebote para ventanas y avisos: arranca en 0,96 con algo de envión, el resorte la lleva
 * hasta ~1,04 y la asienta en 1 (en unos 450 ms).
 */
export function entradaConRebote(reducir: boolean | null) {
  if (reducir) {
    return { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: 0.2 } } };
  }
  return {
    initial: { opacity: 0, scale: 0.96 },
    animate: {
      opacity: 1,
      scale: 1,
      transition: { scale: { ...REBOTE, velocity: 2 }, opacity: { duration: 0.2, ease: CURVA_ENTRADA } },
    },
  };
}

/**
 * Seguimiento: el contenido de un panel que entra desde abajo sigue subiendo 8 px cuando el panel
 * frena y vuelve a su lugar en 200 ms. `fin` es cuánto tarda el panel en llegar (segundos).
 */
export function seguimiento(reducir: boolean | null, fin: number) {
  if (reducir) return {};
  return {
    initial: { y: 0 },
    animate: { y: [0, -8, 0], transition: { delay: Math.max(0, fin - 0.04), duration: 0.2, times: [0, 0.4, 1], ease: CURVA_ENTRADA } },
  };
}
