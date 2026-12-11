import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/jost";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
// Sección de helados (Mundo Helado): título y etiquetas
import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/archivo/600.css";
import "@fontsource/archivo/700.css";
import "./globals.css";
import { getTienda } from "@/lib/tienda";
import { SCRIPT_TEMA } from "@/lib/tema-script";

export async function generateMetadata(): Promise<Metadata> {
  const { negocio } = await getTienda();
  return {
    title: `${negocio.nombre} — ${negocio.eslogan.replace(/\s*\n\s*/g, " ")}`,
    description: `Productos, precios y ofertas de ${negocio.nombre}. Armá tu pedido y envialo al negocio.`,
  };
}

export const viewport: Viewport = {
  themeColor: "#0f2238",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Modo oscuro elegido por la persona, aplicado antes de pintar */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
