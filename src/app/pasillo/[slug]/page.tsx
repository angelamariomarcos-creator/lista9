import { notFound } from "next/navigation";
import PantallaPasillo from "@/components/PantallaPasillo";
import { PASILLOS } from "@/lib/pasillos";

export default async function PasilloPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!PASILLOS.some((p) => p.slug === slug)) notFound();
  return <PantallaPasillo slug={slug} />;
}
