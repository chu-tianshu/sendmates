import { gradeLabel } from "@/lib/grades";
import type { Climber } from "@/lib/climbers";
import type { Problem } from "@/lib/reasons";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">{title}</h3>
      {children}
    </div>
  );
}

const none = <p className="text-sm text-zinc-400">Not added yet</p>;

const chips = (items: string[]) =>
  items.length ? (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <li key={x} className="rounded-full bg-zinc-100 px-3 py-1 text-sm">{x}</li>
      ))}
    </ul>
  ) : (
    none
  );

const problems = (items: Problem[]) =>
  items.length ? (
    <ul className="divide-y divide-zinc-200">
      {items.map((p) => (
        <li key={p.id} className="flex justify-between gap-3 py-1.5 text-sm">
          <span>
            {p.name}
            {p.area && <span className="text-zinc-500"> · {p.area}</span>}
          </span>
          <span className="font-medium">{p.grade}</span>
        </li>
      ))}
    </ul>
  ) : (
    none
  );

export function ClimberDetails({ c }: { c: Climber }) {
  const stats = [
    [
      "Grade range",
      c.grade_min != null && c.grade_max != null
        ? `${gradeLabel(Number(c.grade_min))}–${gradeLabel(Number(c.grade_max))}`
        : "–",
    ],
    ["Height", c.height_cm ? `${c.height_cm} cm` : "–"],
    ["Wingspan", c.wingspan_cm ? `${c.wingspan_cm} cm` : "–"],
  ];

  return (
    <div className="space-y-4">
      {c.bio && <p className="text-sm text-zinc-700">{c.bio}</p>}
      <dl className="grid grid-cols-3 gap-2 text-center">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-zinc-50 px-2 py-2">
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <Section title="Styles">{chips(c.styles)}</Section>
      <Section title="Favorite crags">{chips(c.crags)}</Section>
      <Section title="Wishlist">{problems(c.wishlist)}</Section>
      <Section title="Notable sends">{problems(c.sends)}</Section>
    </div>
  );
}
