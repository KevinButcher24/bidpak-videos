// QA for short vertical cuts (episodes with a short.yaml): writes qa-report.md + qa-contact-sheet.jpg
import fs from "node:fs";
import path from "node:path";
import { readJson } from "../lib/episode.js";
import { ffmpeg, run } from "../lib/proc.js";
import { loadShort } from "../compositor/short.js";

export function qaShort(id: string): string[] {
  const { spec, work, video, srt, out } = loadShort(id);
  const problems: string[] = [], rows: string[] = [];
  const check = (name: string, ok: boolean, detail: string) => { rows.push(`| ${name} | ${detail} | ${ok ? "✅" : "❌"} |`); if (!ok) problems.push(`${name}: ${detail}`); };
  if (!fs.existsSync(video)) throw new Error("The short video hasn't been built yet");
  const js = JSON.parse(run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,duration,width,height", "-of", "json", video]));
  const v = js.streams.find((s: any) => s.codec_type === "video"), a = js.streams.find((s: any) => s.codec_type === "audio");
  const total = +js.format.duration;
  check("Size", v.width === 1080 && v.height === 1920, `${v.width}x${v.height}`);
  check("Length (30 to 45 s)", total >= 30 && total <= 45, `${total.toFixed(2)} s`);
  check("Audio matches video", Math.abs(+v.duration - +a.duration) <= 0.1, `${(+v.duration - +a.duration).toFixed(3)} s apart`);
  const l = ffmpeg(["-nostats", "-i", video, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]), sum = l.slice(l.lastIndexOf("Summary:"));
  const lufs = +(sum.match(/I:\s+(-?[\d.]+) LUFS/)?.[1] ?? NaN), peak = +(sum.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1] ?? NaN);
  check("Loudness (-14 LUFS)", Math.abs(lufs + 14) <= 1, `${lufs} LUFS`);
  check("Peak (at most -0.9 dBFS)", peak <= -0.9, `${peak} dBFS`);
  const tl = readJson<{ clips: { id: string; mute?: boolean; len: number; say?: string }[] }>(path.join(work, "short-timeline.json"));
  const k = tl.clips.findIndex(c => /\b(demo|trial)\b/i.test(c.say ?? "") && /^(book|try|start)/i.test(c.say ?? ""));
  const pause = k > 0 && tl.clips[k - 1].mute ? tl.clips[k - 1].len : 0;
  check("One-second pause before the ask", Math.abs(pause - 1) <= 0.1, `${pause.toFixed(2)} s`);
  const text = [fs.readFileSync(srt, "utf8"), spec.title, spec.end.line, spec.end.url, ...spec.cards.flatMap(c => [...(c.title ?? []), c.head ?? "", c.tag ?? "", ...(c.items ?? []).map(i => i.text)])].join("\n");
  const names = (text.match(/\bbid\s?pak\b(?!\.com)/gi) ?? []).filter(m => m !== "BidPak");
  check("BidPak spelled right", !names.length, names.join(", ") || "all good");
  check('No " symbol', !/["“”″]/.test(text), "captions and cards");
  check('Never says "avatar"', !/avatar/i.test(text), "captions and cards");
  const said = spec.clips.map(c => c.say).filter(Boolean).join(" ").replace(/\s+/g, " ");
  const shown = fs.readFileSync(srt, "utf8").split("\n").filter(x => x && !/^\d+$/.test(x) && !x.includes("-->")).join(" ");
  check("Captions match the approved script", said === shown, `${shown.split(" ").length} words`);
  const every = 2, cols = 7, n = Math.floor(total / every) + 1;
  ffmpeg(["-i", video, "-vf", `select='not(mod(n,${every * 30}))',scale=270:480,pad=278:488:4:4:white,tile=${cols}x${Math.ceil(n / cols)}:color=white`, "-frames:v", "1", "-update", "1", "-q:v", "3", path.join(out, "qa-contact-sheet.jpg")]);
  fs.writeFileSync(path.join(out, "qa-report.md"), [`# QA report: ${id}`, "", problems.length ? `**${problems.length} problem(s)**` : "**✅ All checks passed.**", "", "| Check | Result | |", "|---|---|---|", ...rows, "", "`qa-contact-sheet.jpg`: one frame every 2 seconds."].join("\n") + "\n");
  console.log(problems.length ? `QA: ${problems.length} problem(s)\n  ${problems.join("\n  ")}` : "QA: all checks passed");
  return problems;
}
