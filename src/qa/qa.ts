// Stage D: qa-report.md + qa-contact-sheet.jpg
import fs from "node:fs";
import path from "node:path";
import { loadEpisode, readJson } from "../lib/episode.js";
import { ffmpeg, run } from "../lib/proc.js";
import { qaShort } from "./qa-short.js";

const probe = (f: string) => {
  const js = JSON.parse(run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,duration,width,height", "-of", "json", f]));
  const v = js.streams.find((s: any) => s.codec_type === "video"), a = js.streams.find((s: any) => s.codec_type === "audio");
  return { total: +js.format.duration, video: +v?.duration, audio: +a?.duration, size: v ? `${v.width}x${v.height}` : "?" };
};

function loudness(f: string) {
  const out = ffmpeg(["-nostats", "-i", f, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const sum = out.slice(out.lastIndexOf("Summary:"));
  return { lufs: +(sum.match(/I:\s+(-?[\d.]+) LUFS/)?.[1] ?? NaN), peak: +(sum.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1] ?? NaN) };
}

function tile(f: string, w: number, h: number, cols: number, out: string, every = 10) {
  const total = probe(f).total;
  // Frames at 0, 10, 20 … plus one just before the end (so intro and outro both show).
  const times = Array.from({ length: Math.floor(total / every) + 1 }, (_, i) => i * every);
  if (total - times.at(-1)! > 2) times.push(total - 1);
  const rows = Math.ceil(times.length / cols);
  const sel = times.map(t => `eq(n,${Math.round(t * 30)})`).join("+");
  ffmpeg(["-i", f, "-vf", `select='${sel}',scale=${w}:${h},pad=${w + 8}:${h + 8}:4:4:white,tile=${cols}x${rows}:color=white`, "-frames:v", "1", "-update", "1", out]);
}

export function qa(id: string) {
  const { ep, p } = loadEpisode(id);
  const L = path.join(p.out, `${p.epNum}_16x9.mp4`), V = path.join(p.out, `${p.epNum}_9x16.mp4`), srt = path.join(p.out, `${p.epNum}.srt`);
  const lines: string[] = [`# QA report: ${ep.id}`, "", `_${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC_`, ""];
  const problems: string[] = [];

  lines.push("## Durations", "", "| Format | Size | Total | Video | Audio | A/V match |", "|---|---|---|---|---|---|");
  for (const [name, f] of [["Landscape 16:9", L], ["Vertical 9:16", V]] as const) {
    if (!fs.existsSync(f)) { lines.push(`| ${name} | missing | | | | ❌ |`); problems.push(`${name} video is missing`); continue; }
    const d = probe(f);
    const ok = Math.abs(d.video - d.audio) <= 0.1;
    if (!ok) problems.push(`${name}: audio and video lengths differ by ${Math.abs(d.video - d.audio).toFixed(2)} s`);
    lines.push(`| ${name} | ${d.size} | ${d.total.toFixed(2)} s | ${d.video.toFixed(2)} s | ${d.audio.toFixed(2)} s | ${ok ? "✅" : "❌"} |`);
    if (d.total < 120 || d.total > 190) lines.push(`|  | ${d.total < 120 ? "shorter than 2 min" : "longer than 3 min"} | | | | ⚠️ |`);
  }

  lines.push("", "## Loudness", "");
  if (fs.existsSync(L)) {
    const l = loudness(L);
    const ok = Math.abs(l.lufs + 14) <= 1 && l.peak <= -0.9;
    if (!ok) problems.push(`Loudness ${l.lufs} LUFS / peak ${l.peak} dBFS (target -14 LUFS, -1 dBTP)`);
    lines.push(`- Integrated: **${l.lufs} LUFS** (target -14) ${Math.abs(l.lufs + 14) <= 1 ? "✅" : "❌"}`, `- Peak: **${l.peak} dBFS** (target ≤ -1) ${l.peak <= -0.9 ? "✅" : "❌"}`);
  }

  lines.push("", "## Screen actions", "");
  if (fs.existsSync(p.actionsLog)) {
    const log = fs.readFileSync(p.actionsLog, "utf8").split("\n");
    const bad = log.filter(l => /FAILED|ERROR/.test(l)), over = log.filter(l => /OVER TIME/.test(l)), warn = log.filter(l => /WARNING/.test(l));
    if (bad.length) problems.push(`${bad.length} screen action(s) failed`);
    lines.push(`- Failed actions: **${bad.length}** ${bad.length ? "❌" : "✅"}`, ...bad.map(l => `  - ${l.trim()}`));
    lines.push(`- Segments that ran over time: **${over.length}**`, ...over.map(l => `  - ${l.trim()}`));
    if (warn.length) lines.push(`- Warnings: ${warn.length}`, ...warn.map(l => `  - ${l.trim()}`));
  } else lines.push("- No actions.log (screen not recorded by the recorder) ⚠️");

  lines.push("", "## Brand checks (captions and on-screen text)", "");
  const texts: [string, string][] = [["title", ep.title], ["short_title", ep.short_title], ["cta", ep.cta ?? ""], ["series", ep.series ?? ""]];
  if (fs.existsSync(srt)) texts.push(["captions", fs.readFileSync(srt, "utf8")]);
  const wrongName = texts.flatMap(([k, t]) => (t.match(/\bbid\s?pak\b/gi) ?? []).filter(m => m !== "BidPak").map(m => `${k}: "${m}"`));
  const inchMarks = texts.flatMap(([k, t]) => (t.match(/.{0,12}["“”″].{0,12}/g) ?? []).map(m => `${k}: …${m}…`));
  if (wrongName.length) problems.push(`Brand name misspelled ${wrongName.length} time(s)`);
  if (inchMarks.length) problems.push(`" symbol found ${inchMarks.length} time(s)`);
  lines.push(`- "BidPak" misspellings: **${wrongName.length}** ${wrongName.length ? "❌" : "✅"}`, ...wrongName.map(x => `  - ${x}`));
  lines.push(`- " symbols: **${inchMarks.length}** ${inchMarks.length ? "❌" : "✅"}`, ...inchMarks.map(x => `  - ${x}`));
  const capsFile = path.join(p.work, "captions.json");
  if (fs.existsSync(capsFile)) {
    const caps = readJson<{ start: number; end: number; lines: string[] }[]>(capsFile);
    const long = caps.filter(c => c.lines.length > 2 || c.lines.some(l => l.length > 32));
    lines.push(`- Captions: ${caps.length}, over 2 lines or 32 characters: **${long.length}** ${long.length ? "⚠️" : "✅"}`);
  }

  const res = path.join(p.work, "compose-result.json");
  if (fs.existsSync(res)) {
    const r = readJson<{ warnings: string[] }>(res);
    if (r.warnings.length) lines.push("", "## Compositor notes", "", ...r.warnings.map(w => `- ${w}`));
  }

  // Contact sheet
  const sheet = path.join(p.out, "qa-contact-sheet.jpg");
  const tl = path.join(p.work, "sheet_l.png"), tv = path.join(p.work, "sheet_v.png");
  if (fs.existsSync(L) && fs.existsSync(V)) {
    tile(L, 312, 176, 6, tl);
    tile(V, 148, 264, 12, tv);
    ffmpeg(["-i", tl, "-i", tv, "-filter_complex", "[0]pad=1920:ih+24:(ow-iw)/2:0:white[a];[1]pad=1920:ih:(ow-iw)/2:0:white[b];[a][b]vstack", "-q:v", "3", sheet]);
    lines.push("", "## Contact sheet", "", "`qa-contact-sheet.jpg`: top = landscape, bottom = vertical, one frame every 10 seconds.");
  }

  lines.splice(4, 0, problems.length ? `**${problems.length} problem(s):**\n\n${problems.map(x => `- ❌ ${x}`).join("\n")}\n` : "**✅ All checks passed.**\n");
  fs.writeFileSync(path.join(p.out, "qa-report.md"), lines.join("\n") + "\n");
  console.log(problems.length ? `QA: ${problems.length} problem(s), see qa-report.md` : "QA: all checks passed");
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const id = process.argv[2];
  if (!id) { console.error("Usage: npm run qa -- <episode-id>"); process.exit(1); }
  try { if (fs.existsSync(path.join("episodes", id, "short.yaml"))) process.exit(qaShort(id).length ? 1 : 0); qa(id); } catch (e: any) { console.error(e.message); process.exit(1); }
}
