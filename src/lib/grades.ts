// V-scale as floats, matching problems.grade_value (VB = -1, V0 = 0, ...).
export const GRADES = [
  { value: -1, label: "VB" },
  ...Array.from({ length: 18 }, (_, i) => ({ value: i, label: `V${i}` })),
];
