import { gradeLabel } from "@/lib/grades";

export function PersonLine({
  name,
  region,
  gradeMin,
  gradeMax,
}: {
  name: string;
  region: string | null;
  gradeMin: number | null;
  gradeMax: number | null;
}) {
  const sub = [
    region,
    gradeMin != null && gradeMax != null
      ? `${gradeLabel(Number(gradeMin))}–${gradeLabel(Number(gradeMax))}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div>
      <p className="font-semibold">{name}</p>
      {sub && <p className="text-sm text-zinc-500">{sub}</p>}
    </div>
  );
}
