"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Bocadillo from "@/components/Bocadillo";
import DibujoPasillo from "@/components/DibujoPasillo";
import Rex from "@/components/Rex";
import { euros } from "@/lib/familia";
import { pasilloDe } from "@/lib/pasillos";
import { useRex } from "@/lib/rex";
import { createClient } from "@/lib/supabase";

type Ticket = {
  id: string;
  total: number;
  creado_en: string;
  ticket_items: { nombre_producto: string; categoria: string; precio: number }[];
};

const SEMANAS = [
  [1, 7],
  [8, 14],
  [15, 21],
  [22, 31],
];

export default function GastosPage() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    const inicioMes = new Date();
    inicioMes.setDate(1);
    inicioMes.setHours(0, 0, 0, 0);

    createClient()
      .from("tickets")
      .select("id, total, creado_en, ticket_items(nombre_producto, categoria, precio)")
      .gte("creado_en", inicioMes.toISOString())
      .order("creado_en", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error al cargar los gastos:", error);
        setFallo(!!error);
        setTickets((data as unknown as Ticket[] | null) ?? []);
      });
  }, []);

  const total = (tickets ?? []).reduce((acc, t) => acc + Number(t.total || 0), 0);
  const contexto = total === 0 ? "gastos_cero" : total < 100 ? "gastos_bajo" : total < 300 ? "gastos_medio" : "gastos_alto";
  const frases = useRex(tickets && !fallo ? [contexto] : []);

  const hoy = new Date();
  const mes = hoy.toLocaleDateString("es-ES", { month: "long" });
  const ultimoDia = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();

  const semanas = SEMANAS.map(([desde, hasta]) => ({
    nombre: `${desde} al ${Math.min(hasta, ultimoDia)}`,
    total: (tickets ?? [])
      .filter((t) => {
        const dia = new Date(t.creado_en).getDate();
        return dia >= desde && dia <= hasta;
      })
      .reduce((acc, t) => acc + Number(t.total || 0), 0),
  }));
  const maxSemana = Math.max(...semanas.map((s) => s.total), 1);

  const categorias = new Map<string, number>();
  for (const t of tickets ?? []) {
    for (const i of t.ticket_items) {
      const nombre = pasilloDe(i.categoria).nombre;
      categorias.set(nombre, (categorias.get(nombre) ?? 0) + Number(i.precio));
    }
  }
  const culpables = [...categorias].sort((a, b) => b[1] - a[1]);

  function descargar() {
    const celda = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const importe = (n: number) => Number(n).toFixed(2).replace(".", ",");
    const filas = [...(tickets ?? [])].reverse().flatMap((t) => {
      const fecha = new Date(t.creado_en).toLocaleDateString("es-ES");
      if (t.ticket_items.length === 0) return [[fecha, "Ticket sin detalle", "", importe(t.total)]];
      return t.ticket_items.map((i) => [fecha, i.nombre_producto, i.categoria, importe(i.precio)]);
    });
    // El BOM y el punto y coma hacen que el Excel en español lo abra bien
    const csv = "\ufeff" + [["Fecha", "Producto", "Categoría", "Precio (EUR)"], ...filas, ["", "TOTAL", "", importe(total)]].map((f) => f.map(celda).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `gastos_${mes}_${hoy.getFullYear()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="pb-44">
      <header className="overflow-hidden bg-rex text-white">
        <div className="ancho relative h-[218px]">
          <Rex gesto={total >= 300 ? "duda" : "si"} key={contexto} className="absolute right-1 top-[64px] w-[138px]" />
          <div className="px-5 pt-3.5 lg:px-0">
            <h1 className="font-rex text-[22px]/[30px] font-bold">Gastado en {mes}</h1>
            <p className="font-rex text-[50px]/[54px] font-extrabold">{tickets ? euros(total) : "..."}</p>
          </div>
          {frases[contexto] && (
            <div className="absolute left-5 top-[112px] w-[calc(100%-178px)] sm:left-auto sm:right-[172px] sm:w-max sm:max-w-md">
              <Bocadillo key={frases[contexto]}>{frases[contexto]}</Bocadillo>
            </div>
          )}
        </div>
      </header>

      <div className="ancho px-5 pt-4">
        {fallo && <p className="py-8 text-center">No he podido cargar los gastos. Recarga la página.</p>}

        {total > 0 && (
          <section className="lg:max-w-xl">
            <h2 className="font-rex text-[19px] font-bold">Por semana</h2>
            <ul className="grid grid-cols-4 gap-3">
              {semanas.map((s) => (
                <li key={s.nombre} className="flex h-[140px] flex-col items-center justify-end gap-1">
                  <span className="font-rex font-bold">{Math.round(s.total)} €</span>
                  <div className={`w-full rounded-t-lg border-2 border-tinta ${s.total === maxSemana ? "bg-mostaza" : "bg-[#a9c794]"}`} style={{ height: Math.max((s.total / maxSemana) * 88, 6) }} />
                  <span className="text-[13px] text-[#3c4634]">{s.nombre}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {culpables.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2 font-rex text-[19px] font-bold">Los culpables</h2>
            <ul className="grid gap-2.5 lg:grid-cols-2 lg:gap-x-8">
              {culpables.map(([nombre, importe]) => (
                <li key={nombre} className="flex items-center gap-3">
                  <DibujoPasillo pasillo={pasilloDe(nombre)} className="size-[50px] flex-none" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between font-semibold">
                      <span>{nombre}</span>
                      <span>{euros(importe)}</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#dde3d2]">
                      <div className="h-full rounded-full bg-rex" style={{ width: `${(importe / culpables[0][1]) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tickets && tickets.length > 0 && (
          <section className="mt-6">
            <div className="mb-1 flex min-h-11 items-center justify-between">
              <h2 className="font-rex text-[19px] font-bold">Tickets</h2>
              <button onClick={descargar} className="h-11 font-semibold underline">Descargar para Excel</button>
            </div>
            <ul className="overflow-hidden rounded-[18px] bg-white">
              {tickets.map((t) => (
                <li key={t.id} className="flex h-[52px] items-center justify-between border-b border-linea px-4 last:border-0">
                  <span>{new Date(t.creado_en).toLocaleDateString("es-ES", { weekday: "long", day: "numeric" })}</span>
                  <span className="font-rex text-lg font-bold">{euros(Number(t.total))}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="pie-fijo z-20 px-5 pb-3">
        <Link href="/tickets" className="mx-auto flex h-[58px] max-w-[39.5rem] items-center justify-center rounded-[18px] border-2 border-tinta bg-mostaza font-rex text-xl font-extrabold">
          Apuntar un ticket
        </Link>
      </div>
    </main>
  );
}
