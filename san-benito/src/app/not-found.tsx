import Link from "next/link";
import { getTienda } from "@/lib/tienda";

/** Dirección que no existe: lo dice claro y ofrece salidas (la tienda, los productos y WhatsApp). */
export default async function NoEncontrada() {
  const { negocio } = await getTienda();
  const boton = "inline-flex min-h-12 items-center rounded-full px-6 font-medium transition-colors duration-150";
  return (
    <main className="grid min-h-svh place-items-center bg-lapis-hondo px-4 py-8 text-center font-texto text-marfil">
      <div className="w-full max-w-[560px]">
        <p className="font-titulo text-3xl text-oro-claro">{negocio.nombre}</p>
        <p aria-hidden className="mt-8 mb-2 font-titulo text-[clamp(88px,22vw,160px)] leading-none font-semibold text-oro">
          404
        </p>
        <h1 className="font-titulo text-[clamp(28px,6vw,40px)] leading-[1.1] font-semibold [text-wrap:balance]">Esta página no existe</h1>
        <p className="mx-auto mt-4 max-w-[40ch] text-marfil/75 [text-wrap:pretty]">
          Puede que el enlace esté mal escrito o que la página ya no esté. La tienda sigue abierta: elegí por dónde seguir.
        </p>
        <nav aria-label="Salidas" className="mt-8 flex flex-wrap justify-center gap-2">
          <Link href="/" className={`${boton} bg-oro text-tinta hover:bg-[#d8b65e]`}>
            Ir a la tienda
          </Link>
          <Link href="/#productos" className={`${boton} border border-marfil/30 hover:bg-marfil/10`}>
            Ver productos
          </Link>
          {negocio.whatsapp && (
            <a href={`https://wa.me/${negocio.whatsapp}`} rel="noopener noreferrer" className={`${boton} border border-marfil/30 hover:bg-marfil/10`}>
              Escribinos por WhatsApp
            </a>
          )}
        </nav>
      </div>
    </main>
  );
}
