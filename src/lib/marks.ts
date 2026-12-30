/** Découpe un texte autour des passages surlignés. Un passage absent du texte est ignoré : rien n'est jamais ajouté. */
export function marks(text: string, highlights: string[] = []): { text: string; on: boolean }[] {
  const on = new Uint8Array(text.length);
  for (const h of highlights) {
    const at = h.trim() ? text.indexOf(h.trim()) : -1;
    if (at >= 0) on.fill(1, at, at + h.trim().length);
  }
  const out: { text: string; on: boolean }[] = [];
  for (let i = 0, from = 0; i <= text.length; i++)
    if (i === text.length || on[i] !== on[from]) { if (i > from) out.push({ text: text.slice(from, i), on: on[from] === 1 }); from = i; }
  return out;
}

/** Sans IA : surligne les nombres avec le mot qui suit (« 180 couverts »). */
export const numbers = (text: string) => [...new Set(text.match(/\d+(?:[.,]\d+)?(?:\s?%|\s?h\b(?:\s?\d+)?|\s+[\p{L}'’-]+)?/gu) ?? [])].slice(0, 3);
