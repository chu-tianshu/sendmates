export type Problem = { id: number; name: string; grade: string; area: string | null };

export type Shared = {
  shared_wishlist: Problem[];
  shared_sends: Problem[];
  shared_styles: string[];
  shared_crags: string[];
  grade_overlap: number;
  shared_areas?: string[];
};

const joinNames = (xs: string[]) =>
  xs.length < 3
    ? xs.join(" and ")
    : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`;

const problems = (ps: Problem[]) => joinNames(ps.map((p) => `${p.name} (${p.grade})`));

// "A › B › Fridge, The" -> "The Fridge"
const subArea = (path: string) =>
  path.split(" › ").pop()!.replace(/^[*\s]+/, "").replace(/^(.*), The$/, "The $1");

// One sentence per thing in common.
export function reasons(r: Shared) {
  const lines: string[] = [];
  if (r.shared_wishlist.length)
    lines.push(`You both want to climb ${problems(r.shared_wishlist)}`);
  if (r.shared_crags.length)
    lines.push(`You both love climbing at ${joinNames(r.shared_crags)}`);
  if (r.shared_styles.length)
    lines.push(`You're both into ${joinNames(r.shared_styles.map((s) => s.toLowerCase()))}`);
  // grade_overlap is 0..1; only mention it when the ranges mostly agree.
  if (r.grade_overlap >= 0.5) lines.push("You climb at a similar level");
  if (r.shared_sends.length)
    lines.push(`You've both sent ${problems(r.shared_sends)}`);
  // A minor signal, so it goes last and names two sub-areas at most.
  if (r.shared_areas?.length)
    lines.push(`You both have projects in ${joinNames(r.shared_areas.slice(0, 2).map(subArea))}`);
  return lines;
}
