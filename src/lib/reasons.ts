export type Problem = { id: number; name: string; grade: string; area: string | null };

export type Shared = {
  shared_wishlist: Problem[];
  shared_sends: Problem[];
  shared_styles: string[];
  shared_crags: string[];
  grade_overlap: number;
};

const names = (ps: Problem[]) =>
  ps.map((p) => `${p.name} (${p.grade})`).join(", ");

const joinNames = (xs: string[]) =>
  xs.length < 3
    ? xs.join(" and ")
    : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`;

// "Also wants to climb A (V5); also sent B (V3); loves Calico Basin; also loves Slab and Crimps."
export function reasons(r: Shared) {
  const parts: string[] = [];
  if (r.shared_wishlist.length) parts.push(`also wants to climb ${names(r.shared_wishlist)}`);
  if (r.shared_sends.length) parts.push(`also sent ${names(r.shared_sends)}`);
  if (r.shared_crags.length)
    parts.push(`also loves ${joinNames(r.shared_crags)} ${r.shared_crags.length > 1 ? "crags" : "crag"}`);
  if (r.shared_styles.length) parts.push(`also loves ${joinNames(r.shared_styles)} ${r.shared_styles.length > 1 ? "styles" : "style"}`);
  if (r.grade_overlap > 0) parts.push(`climbs a similar grade range (${Math.round(r.grade_overlap * 100)}% overlap)`);
  if (!parts.length) return null;
  const s = parts.join("; ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}
