import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconoTicket = (p: P) => (
  <Base {...p}>
    <path d="M5 2h14v20l-2.33-1.5L14.33 22 12 20.5 9.67 22l-2.34-1.5L5 22z" />
    <path d="M9 7h6M9 11h6M9 15h4" />
  </Base>
);

export const IconoMas = (p: P) => (
  <Base {...p}>
    <path d="M12 4v16M4 12h16" />
  </Base>
);

export const IconoMenos = (p: P) => (
  <Base {...p}>
    <path d="M4 12h16" />
  </Base>
);

export const IconoCerrar = (p: P) => (
  <Base {...p}>
    <path d="M5 5l14 14M19 5L5 19" />
  </Base>
);

export const IconoCampana = (p: P) => (
  <Base {...p}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </Base>
);

export const IconoPago = (p: P) => (
  <Base {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.5v5M18 9.5v5" />
  </Base>
);

export const IconoCorreo = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </Base>
);

export const IconoBuscar = (p: P) => (
  <Base {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
  </Base>
);

export const IconoFlecha = (p: P) => (
  <Base {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Base>
);

export const IconoCopiar = (p: P) => (
  <Base {...p}>
    <rect x="8" y="8" width="12" height="12" />
    <path d="M4 16V4h12" />
  </Base>
);

export const IconoMensaje = (p: P) => (
  <Base {...p}>
    <path d="M3 4h18v13H8l-5 4z" />
    <path d="M7 9h10M7 13h6" />
  </Base>
);

export const IconoUbicacion = (p: P) => (
  <Base {...p}>
    <path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Base>
);

export const IconoReloj = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </Base>
);

export const IconoCamara = (p: P) => (
  <Base {...p}>
    <rect x="3" y="3" width="18" height="18" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17 7h.01" />
  </Base>
);

export const IconoMenu = (p: P) => (
  <Base {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Base>
);

export const IconoSonido = (p: P) => (
  <Base {...p}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
  </Base>
);

export const IconoSilencio = (p: P) => (
  <Base {...p}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    <path d="M17 9l5 6M22 9l-5 6" />
  </Base>
);

export const IconoCandado = (p: P) => (
  <Base {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Base>
);

export const IconoTelefono = (p: P) => (
  <Base {...p}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </Base>
);

export const IconoRed = (p: P) => (
  <Base {...p}>
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6" />
  </Base>
);

export const IconoPersona = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Base>
);

export const IconoCheck = (p: P) => (
  <Base {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Base>
);

/* Íconos de las secciones (accesos directos del menú) */

export const IconoHelado = (p: P) => (
  <Base {...p}>
    <path d="M7.5 10a4.5 4.5 0 0 1 9 0" />
    <path d="M6.5 10h11L12 22z" />
    <path d="M9 14l5 4M10.5 11.5l4.5 3.5" />
  </Base>
);

export const IconoHoja = (p: P) => (
  <Base {...p}>
    <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z" />
    <path d="M5 19l8-8" />
  </Base>
);

export const IconoBolsa = (p: P) => (
  <Base {...p}>
    <path d="M5 8h14l-1 13H6z" />
    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
  </Base>
);

export const IconoEtiqueta = (p: P) => (
  <Base {...p}>
    <path d="M3 12V4h8l10 10-8 8z" />
    <circle cx="7.5" cy="8.5" r="1.5" />
  </Base>
);

export const IconoBebida = (p: P) => (
  <Base {...p}>
    <path d="M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3z" />
    <path d="M8 12h8" />
  </Base>
);

export const IconoAfiche = (p: P) => (
  <Base {...p}>
    <rect x="5" y="3" width="14" height="18" rx="1" />
    <path d="M8 7h8M8 11h8M8 15h5" />
  </Base>
);

export const IconoPasillos = (p: P) => (
  <Base {...p}>
    <path d="M4 3v18M20 3v18" />
    <path d="M4 8h5M4 14h5M15 8h5M15 14h5" />
  </Base>
);

export const IconoPasos = (p: P) => (
  <Base {...p}>
    <circle cx="5" cy="6" r="1.5" />
    <circle cx="5" cy="12" r="1.5" />
    <circle cx="5" cy="18" r="1.5" />
    <path d="M10 6h10M10 12h10M10 18h10" />
  </Base>
);
