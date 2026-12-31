const EN_CHROME = "intent://lista9.vercel.app/#Intent;scheme=https;package=com.android.chrome;end";

/** Lo que se enseña cuando la app no arranca. Son enlaces normales para que funcionen aunque falle todo lo demás. */
export default function SalidaDeEmergencia({ detalle = "" }: { detalle?: string }) {
  const boton = "flex h-[54px] w-full items-center justify-center rounded-[18px] border-2 border-tinta font-rex text-lg font-bold";
  return (
    <div className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <p>Rex no se despierta. Suele ser la cobertura.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={`${boton} bg-mostaza`}>
        Reintentar
      </a>
      <a href={EN_CHROME} className={`${boton} solo-android bg-white`}>
        Abrir en Chrome
      </a>
      <p id="fallo" suppressHydrationWarning className="text-sm text-gris [overflow-wrap:anywhere]">
        {detalle}
      </p>
    </div>
  );
}
