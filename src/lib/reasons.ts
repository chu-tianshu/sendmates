export type Problem = { id: number; name: string; grade: string; area: string | null };

export type Shared = {
  shared_wishlist: Problem[];
  shared_sends: Problem[];
  shared_styles: string[];
  shared_crags: string[];
  grade_overlap: number;
};

const joinNames = (xs: string[]) =>
  xs.length < 3
    ? xs.join(" and ")
    : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`;

const problems = (ps: Problem[]) => joinNames(ps.map((p) => `${p.name} (${p.grade})`));

// One sentence per thing in common, strongest first.
export function reasons(r: Shared) {
  const lines: string[] = [];
  if (r.shared_wishlist.length)
    lines.push(`You both want to climb ${problems(r.shared_wishlist)}`);
  if (r.shared_sends.length)
    lines.push(`You've both sent ${problems(r.shared_sends)}`);
  if (r.shared_crags.length)
    lines.push(`You both love climbing at ${joinNames(r.shared_crags)}`);
  if (r.shared_styles.length)
    lines.push(`You're both into ${joinNames(r.shared_styles.map((s) => s.toLowerCase()))}`);
  // grade_overlap is 0..1; only call it "similar" when the ranges mostly agree.
  if (r.grade_overlap >= 0.5) lines.push("You climb at a similar level");
  else if (r.grade_overlap > 0) lines.push("Some of your grades overlap");
  return lines;
}
