import { spawnSync } from "node:child_process";

export function run(cmd: string, args: string[], opts: { quiet?: boolean } = {}): string {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    const tail = (r.stderr || "").split("\n").slice(-25).join("\n");
    throw new Error(`${cmd} failed (exit ${r.status}).\n${tail}`);
  }
  if (!opts.quiet && process.env.VERBOSE) process.stderr.write(r.stderr || "");
  return (r.stdout || "") + (r.stderr || "");
}

export function ffmpeg(args: string[]): string {
  return run("ffmpeg", ["-hide_banner", "-y", ...args]);
}

export function duration(file: string, stream?: "v" | "a"): number {
  const sel = stream ? ["-select_streams", `${stream}:0`, "-show_entries", "stream=duration"] : ["-show_entries", "format=duration"];
  const out = run("ffprobe", ["-v", "error", ...sel, "-of", "default=nw=1:nk=1", file]);
  const n = parseFloat(out.trim().split("\n")[0]);
  if (!isFinite(n)) throw new Error(`Couldn't read the length of ${file}`);
  return n;
}

export function python(): string {
  return process.env.PYTHON || ".venv/bin/python";
}
