"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const DESTINOS = [
  { href: "/", nombre: "Inicio", tambien: ["/pasillo", "/historial", "/cuenta", "/cenas"], trazo: "M3 11 L12 3 L21 11 V21 H15 V14 H9 V21 H3 Z" },
  { href: "/cesta", nombre: "Cesta", tambien: [], trazo: "M2 4 H5 L8 15 H18 L21 7 H6 M9 19.500 V20.500 M17 19.500 V20.500" },
  { href: "/despensa", nombre: "Despensa", tambien: ["/despensa/inventario"], trazo: "M4 3 V21 M20 3 V21 M4 11 H20 M4 19 H20 M8 11 V6 H12 V11 M14 19 V15 H17 V19" },
  { href: "/gastos", nombre: "Gastos", tambien: ["/tickets"], trazo: "M5 3 H19 V21 L16.500 19 L14 21 L12 19 L10 21 L7.500 19 L5 21 Z M9 8 H15 M9 12 H15" },
];

export default function NavInferior() {
  const ruta = usePathname();
  if (ruta === "/login") return null;

  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-tinta bg-white pb-[env(safe-area-inset-bottom)] lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:w-52 lg:border-r-2 lg:border-t-0">
      <p className="hidden px-5 pb-4 pt-6 font-rex text-[26px] font-extrabold lg:block">La Lista 9.0</p>
      <ul className="mx-auto grid h-[72px] max-w-2xl grid-cols-4 px-3 lg:flex lg:h-auto lg:flex-col lg:gap-1.5">
        {DESTINOS.map((d) => {
          const aqui = ruta === d.href || d.tambien.some((t) => ruta.startsWith(t));
          return (
            <li key={d.href}>
              <Link
                href={d.href}
                aria-current={ruta === d.href ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[13px] lg:h-14 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-4 lg:text-[17px] ${aqui ? "font-bold text-rex-oscuro lg:bg-papel" : "font-semibold text-gris"}`}
              >
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill={aqui ? "#f5c944" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
                  <path d={d.trazo} />
                </svg>
                {d.nombre}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
