type Props = { gesto?: "si" | "duda"; className?: string };

export default function Rex({ gesto = "si", className = "" }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/rex/${gesto}.webp`}
      alt={gesto === "si" ? "Senior Rex levanta el pulgar" : "Senior Rex cruza los dedos con cara de duda"}
      className={`rex-asoma pointer-events-none h-auto ${className}`}
    />
  );
}
