type Props = { nombre: string; emoji: string; favorito: boolean; onAlternar: () => void };

/** El dibujo del producto con su estrella: se toca para guardarlo o quitarlo de favoritos. */
export default function BotonFavorito({ nombre, emoji, favorito, onAlternar }: Props) {
  return (
    <button
      onClick={onAlternar}
      aria-pressed={favorito}
      aria-label={favorito ? `Quitar ${nombre} de favoritos` : `Guardar ${nombre} en favoritos`}
      title={favorito ? "Quitar de favoritos" : "Guardar en favoritos"}
      className="relative -my-1 flex size-12 flex-none items-center justify-center"
    >
      <span aria-hidden="true" className="text-3xl">{emoji}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute -left-1.5 top-0 size-[22px]" fill={favorito ? "#f5c944" : "#fff"} stroke={favorito ? "#1c2415" : "#8a947e"} strokeWidth="2" strokeLinejoin="round">
        <path d="M12 2.5 L15 9 L22 9.8 L16.800 14.500 L18.200 21.500 L12 18 L5.800 21.500 L7.200 14.500 L2 9.800 L9 9 Z" />
      </svg>
    </button>
  );
}
