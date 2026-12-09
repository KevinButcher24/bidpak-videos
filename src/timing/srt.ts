export interface Cue { start: number; end: number; text: string }

const toSec = (s: string) => {
  const m = s.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!m) throw new Error(`Bad SRT time "${s}"`);
  return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 10 ** m[4].length;
};

export function parseSrt(text: string): Cue[] {
  return text.replace(/\r/g, "").split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).flatMap(b => {
    const lines = b.split("\n");
    const i = lines.findIndex(l => l.includes("-->"));
    if (i < 0) return [];
    const [a, z] = lines[i].split("-->");
    return [{ start: toSec(a), end: toSec(z), text: lines.slice(i + 1).join(" ").trim() }];
  });
}

const fmt = (t: number) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};

export function writeSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${fmt(c.start)} --> ${fmt(c.end)}\n${c.text}\n`).join("\n");
}

/** Split cue-level timing into approximate word timing (proportional to word length). */
export function cuesToWords(cues: Cue[]) {
  const out: { word: string; start: number; end: number }[] = [];
  for (const c of cues) {
    const ws = c.text.split(/\s+/).filter(Boolean);
    const total = ws.reduce((n, w) => n + w.length + 1, 0);
    let t = c.start;
    for (const w of ws) {
      const d = ((w.length + 1) / total) * (c.end - c.start);
      out.push({ word: w, start: t, end: t + d });
      t += d;
    }
  }
  return out;
}
