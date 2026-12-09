// Builds reading captions from timed script words.
import { brandText, DEFAULT_CAPTION_REWRITES } from "../lib/brand.js";
import { norm, ScriptWord } from "../timing/align.js";

export interface Caption { start: number; end: number; lines: string[]; highlights: string[] }

interface Tok { text: string; start: number; end: number; rewritten: boolean }

/** Apply spoken-form -> shorthand rewrites ("two hundred amp" -> "200A") over word sequences. */
function rewrite(words: ScriptWord[], rules: Record<string, string>): Tok[] {
  const keys = Object.entries(rules).map(([k, v]) => ({ k: k.split(/\s+/).flatMap(norm), v }))
    .sort((a, b) => b.k.length - a.k.length);
  const out: Tok[] = [];
  for (let i = 0; i < words.length;) {
    let hit = false;
    for (const { k, v } of keys) {
      const span: ScriptWord[] = []; let got: string[] = [];
      for (let j = i; j < words.length && got.length < k.length; j++) { span.push(words[j]); got = got.concat(norm(words[j].text)); }
      if (got.length === k.length && got.every((g, x) => g === k[x])) {
        const trail = span.at(-1)!.text.match(/[.,!?;:]+$/)?.[0] ?? "";
        out.push({ text: v + trail, start: span[0].start, end: span.at(-1)!.end, rewritten: true });
        i += span.length; hit = true; break;
      }
    }
    if (!hit) { out.push({ text: words[i].text, start: words[i].start, end: words[i].end, rewritten: false }); i++; }
  }
  return out.map(t => ({ ...t, text: brandText(t.text) })).filter(t => t.text.trim());
}

/** Split text into at most 2 balanced lines of <= maxChars. Returns null if it doesn't fit. */
export function wrap(text: string, maxChars: number): string[] | null {
  if (text.length <= maxChars) return [text];
  const ws = text.split(" ");
  let best: string[] | null = null, bestDiff = Infinity;
  for (let i = 1; i < ws.length; i++) {
    const a = ws.slice(0, i).join(" "), b = ws.slice(i).join(" ");
    if (a.length <= maxChars && b.length <= maxChars && Math.abs(a.length - b.length) < bestDiff) { best = [a, b]; bestDiff = Math.abs(a.length - b.length); }
  }
  return best;
}

export function buildCaptions(words: ScriptWord[], opts: { rewrites?: Record<string, string>; highlight?: string[]; maxChars?: number; maxDur?: number; minDur?: number } = {}): Caption[] {
  const maxChars = opts.maxChars ?? 32, maxDur = opts.maxDur ?? 2.5, minDur = opts.minDur ?? 1.0;
  const toks = rewrite(words, { ...DEFAULT_CAPTION_REWRITES, ...(opts.rewrites ?? {}) });
  const hl = new Set((opts.highlight ?? []).map(h => brandText(h).toLowerCase().replace(/[.,!?;:]+$/, "")));
  const textOf = (g: Tok[]) => g.map(x => x.text).join(" ");
  const durOf = (g: Tok[]) => g.at(-1)!.end - g[0].start;
  // 1) sentences (also split on long pauses)
  const sentences: Tok[][] = [];
  let cur: Tok[] = [];
  toks.forEach((t, i) => {
    cur.push(t);
    const next = toks[i + 1];
    if (!next || /[.!?]$/.test(t.text) || next.start - t.end > 0.8) { sentences.push(cur); cur = []; }
  });
  // 2) best split of each sentence into captions (small dynamic program)
  const cost = (g: Tok[], isLast: boolean): number => {
    if (!wrap(textOf(g), maxChars)) return Infinity;
    for (let i = 1; i < g.length; i++) if (g[i].start - g[i - 1].end > 0.6) return Infinity;
    const d = durOf(g);
    if (d > maxDur * 1.25) return Infinity;
    let c = 1;
    if (d > maxDur * 1.1) c += 0.6;
    if (!isLast && !/[,;:]$/.test(g.at(-1)!.text)) c += 0.8;   // prefer breaking at commas
    if (g.length <= 2) c += 1.5;                               // avoid orphan words
    if (d < 1.0) c += 0.5;
    return c;
  };
  const groups: Tok[][] = [];
  for (const sen of sentences) {
    const n = sen.length, best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(-1);
    best[0] = 0;
    for (let j = 1; j <= n; j++) for (let i = Math.max(0, j - 16); i < j; i++) {
      const c = best[i] + cost(sen.slice(i, j), j === n);
      if (c < best[j]) { best[j] = c; from[j] = i; }
    }
    if (!isFinite(best[n])) { sen.forEach(t => groups.push([t])); continue; } // fallback: never expected
    const parts: Tok[][] = [];
    for (let j = n; j > 0; j = from[j]) parts.unshift(sen.slice(from[j], j));
    groups.push(...parts);
  }

  const caps: Caption[] = groups.map(g => {
    const text = g.map(x => x.text).join(" ");
    const highlights = g.filter(x => x.rewritten || hl.has(x.text.toLowerCase().replace(/[.,!?;:]+$/, ""))).map(x => x.text.replace(/[.,!?;:]+$/, ""));
    return { start: g[0].start, end: g.at(-1)!.end, lines: wrap(text, maxChars) ?? [text], highlights };
  });
  // Readability: hold each caption at least minDur (without overlapping the next), close small gaps.
  for (let i = 0; i < caps.length; i++) {
    const next = caps[i + 1]?.start ?? Infinity;
    let end = Math.max(caps[i].end, caps[i].start + minDur);
    if (next - end < 0.35) end = next;
    caps[i].end = Math.min(end + 0.15, next);
  }
  return caps;
}

export function captionsToSrtText(c: Caption) { return c.lines.join("\n"); }
