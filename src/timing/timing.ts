// Stage A2: avatar.srt (or local speech model) + episode.yaml -> timing.json + word timings.
import fs from "node:fs";
import { loadEpisode, writeJson } from "../lib/episode.js";
import { duration, run, python } from "../lib/proc.js";
import { parseSrt, cuesToWords } from "./srt.js";
import { align, TimedWord } from "./align.js";

export function buildTiming(id: string, opts: { source?: "srt" | "speech" } = {}) {
  const { ep, p } = loadEpisode(id);
  if (!fs.existsSync(p.avatar)) throw new Error(`avatar.mp4 is missing from episodes/${id}. Render it in HeyGen first.`);
  const audioEnd = duration(p.avatar);
  // Default: the local speech model (word-level, measured ~0.2-0.4 s more precise than
  // HeyGen's line-level SRT). Falls back to avatar.srt if the model can't run.
  let source = opts.source ?? "speech";
  let heard: TimedWord[];
  if (source === "srt") {
    if (!fs.existsSync(p.srt)) throw new Error("avatar.srt not found");
    heard = cuesToWords(parseSrt(fs.readFileSync(p.srt, "utf8")));
    console.log(`Timing from avatar.srt (${heard.length} words)`);
  } else {
    const wf = `${p.work}/heard-words.json`;
    try {
      if (!fs.existsSync(wf) || fs.statSync(wf).mtimeMs < fs.statSync(p.avatar).mtimeMs) {
        console.log("Timing the voice with the local speech model…");
        run(python(), ["src/timing/transcribe.py", p.avatar, wf]);
      }
      heard = JSON.parse(fs.readFileSync(wf, "utf8"));
    } catch (e: any) {
      if (opts.source === "speech" || !fs.existsSync(p.srt)) throw e;
      console.log("Speech model unavailable; using avatar.srt instead.");
      heard = cuesToWords(parseSrt(fs.readFileSync(p.srt, "utf8")));
    }
  }
  const words = align(ep.segments, heard);

  // Segment boundaries + loud failure on unmatched segments.
  const problems: string[] = [];
  const segs = ep.segments.map(s => {
    const ws = words.filter(w => w.seg === s.id);
    const ratio = ws.filter(w => w.matched).length / Math.max(1, ws.length);
    if (ratio < 0.5) problems.push(`Segment ${s.id}: only ${Math.round(ratio * 100)}% of its words were found in the voice track — does the HeyGen render use the approved script?`);
    else if (!ws[0].matched && !ws.at(-1)!.matched) problems.push(`Segment ${s.id}: couldn't find its first or last words in the voice track`);
    return { segment: s.id, firstWord: ws[0].start, lastWord: ws.at(-1)!.end, matchRatio: +ratio.toFixed(2) };
  });
  if (problems.length) throw new Error("Timing failed:\n  " + problems.join("\n  "));
  const timing = segs.map((s, i) => ({
    segment: s.segment,
    start: +(i === 0 ? 0 : s.firstWord).toFixed(2),
    end: +(i === segs.length - 1 ? audioEnd : segs[i + 1].firstWord).toFixed(2),
  }));
  writeJson(p.timing, timing);
  writeJson(p.words, words);
  console.log(`timing.json written (${timing.length} segments, voice ${audioEnd.toFixed(2)} s)`);
  segs.forEach(s => s.matchRatio < 0.9 && console.log(`  note: ${s.segment} matched ${Math.round(s.matchRatio * 100)}% of words`));
  return timing;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [id, flag] = process.argv.slice(2);
  if (!id) { console.error("Usage: npm run timing -- <episode-id> [--srt|--speech]"); process.exit(1); }
  try { buildTiming(id, { source: flag === "--srt" ? "srt" : flag === "--speech" ? "speech" : undefined }); }
  catch (e: any) { console.error(e.message); process.exit(1); }
}
