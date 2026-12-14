// Warm, distinct colours for the drawn avatars; white faces read on each.
const palette = [
  "#c2410c",
  "#0f766e",
  "#2563eb",
  "#db2777",
  "#7c3aed",
  "#ca8a04",
  "#059669",
  "#dc2626",
];

/** The same person always gets the same colour. */
export function personColor(id: string): string {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}
