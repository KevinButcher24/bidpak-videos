// Aligns the approved script (truth for TEXT) to recognized/SRT words (truth for TIME).
export interface TimedWord { word: string; start: number; end: number }
export interface ScriptWord { text: string; seg: string; start: number; end: number; matched: boolean }

const ONES = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function numWords(n: number): string[] {
  if (n < 20) return [ONES[n]];
  if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])];
  if (n < 1000) return [ONES[Math.floor(n / 100)], "hundred", ...(n % 100 ? numWords(n % 100) : [])];
  if (n < 1e6) return [...numWords(Math.floor(n / 1000)), "thousand", ...(n % 1000 ? numWords(n % 1000) : [])];
  return [String(n)];
}

/** Normalize one written token into comparable spoken tokens. */
export function norm(token: string): string[] {
  const t = token.toLowerCase().replace(/[$,]/g, "").replace(/[^a-z0-9'.\-]/g, "").replace(/^[.\-']+|[.\-']+$/g, "");
  if (!t) return [];
  return t.split(/[-]/).flatMap(part => {
    const m = part.match(/^(\d+)([a-z]*)$/);
    if (m) return [...numWords(+m[1]), ...(m[2] === "a" ? ["amp"] : m[2] ? [m[2]] : [])];
    return part.replace(/'/g, "") ? [part.replace(/'/g, "")] : [];
  });
}

function sim(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

/**
 * Returns one entry per normalized script token, with time.
 * segments: [{id, narration}] ; heard: timed words from speech model or SRT.
 */
export function align(segments: { id: string; narration: string }[], heard: TimedWord[]) {
  // Script tokens: keep display text on the first normalized piece of each written word.
  const script: { n: string; seg: string; display: string | null }[] = [];
  for (const s of segments) for (const w of s.narration.split(/\s+/).filter(Boolean)) {
    const ns = norm(w);
    ns.forEach((n, i) => script.push({ n, seg: s.id, display: i === 0 ? w : null }));
  }
  const hn: { n: string; start: number; end: number }[] = [];
  for (const h of heard) {
    const ns = norm(h.word);
    ns.forEach((n, i) => {
      const d = (h.end - h.start) / ns.length;
      hn.push({ n, start: h.start + i * d, end: h.start + (i + 1) * d });
    });
  }
  // Global alignment (Needleman–Wunsch), similarity-weighted.
  const A = script.length, B = hn.length, GAP = -0.6;
  const S = Array.from({ length: A + 1 }, () => new Float64Array(B + 1));
  const P = Array.from({ length: A + 1 }, () => new Uint8Array(B + 1)); // 1 diag, 2 up, 3 left
  for (let i = 1; i <= A; i++) { S[i][0] = i * GAP; P[i][0] = 2; }
  for (let j = 1; j <= B; j++) { S[0][j] = j * GAP; P[0][j] = 3; }
  for (let i = 1; i <= A; i++) for (let j = 1; j <= B; j++) {
    const s = sim(script[i - 1].n, hn[j - 1].n);
    const diag = S[i - 1][j - 1] + (s >= 0.5 ? s : s - 1);
    const up = S[i - 1][j] + GAP, left = S[i][j - 1] + GAP;
    if (diag >= up && diag >= left) { S[i][j] = diag; P[i][j] = 1; }
    else if (up >= left) { S[i][j] = up; P[i][j] = 2; }
    else { S[i][j] = left; P[i][j] = 3; }
  }
  const match: (number | null)[] = Array(A).fill(null);
  const good: boolean[] = Array(A).fill(false);
  for (let i = A, j = B; i > 0 || j > 0;) {
    const p = P[i][j];
    if (p === 1) { match[i - 1] = j - 1; good[i - 1] = sim(script[i - 1].n, hn[j - 1].n) >= 0.5; i--; j--; }
    else if (p === 2) i--; else j--;
  }
  // Times; unmatched runs are spread evenly between their matched neighbours.
  const times: ({ start: number; end: number } | null)[] =
    script.map((_, i) => (match[i] != null && good[i] ? { start: hn[match[i]!].start, end: hn[match[i]!].end } : null));
  const real = times.map(t => !!t);
  for (let i = 0; i < A; i++) if (!times[i]) {
    let k = i; while (k < A && !times[k]) k++;
    const t0 = i > 0 ? times[i - 1]!.end : 0;
    const t1 = k < A ? times[k]!.start : Math.max(t0, hn.at(-1)?.end ?? t0);
    const step = (t1 - t0) / (k - i);
    for (let j = i; j < k; j++) times[j] = { start: t0 + step * (j - i), end: t0 + step * (j - i + 1) };
    i = k - 1;
  }
  // Collapse normalized tokens back into written words.
  const words: ScriptWord[] = [];
  script.forEach((s, i) => {
    const t = times[i]!;
    if (s.display !== null) words.push({ text: s.display, seg: s.seg, start: t.start, end: t.end, matched: real[i] });
    else if (words.length) { const w = words[words.length - 1]; w.end = Math.max(w.end, t.end); w.matched = w.matched && real[i]; }
  });
  return words;
}
