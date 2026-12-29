export default function BarrasNivel({ barras }: { barras: number }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-2 w-6 rounded-full ${i <= barras ? "bg-tinta" : "bg-[#c5ceb7]"}`} />
      ))}
    </span>
  );
}
