// HTML templates for every graphic the compositor overlays. Rendered to PNG by lib/render.ts.
import { BRAND } from "../lib/brand.js";
import { esc } from "../lib/render.js";
import { Caption } from "./captions.js";

const B = BRAND;

/** Episode subtitle without the series name ("How To Bid That? 200 Amp…" -> "200 Amp…"). */
export function episodeLine(title: string, series: string = B.showName) {
  const name = series.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return title.replace(new RegExp(`^\\s*${name}\\s*[:\\-–—]?\\s*`, "i"), "").trim() || title;
}

function logo(src: string | null, height: number) {
  return src
    ? `<img src="${src}" style="height:${height}px;display:block">`
    : `<div style="height:${height}px;padding:0 ${height * 0.4}px;border:3px dashed rgba(255,255,255,.55);border-radius:12px;display:flex;align-items:center;font-size:${height * 0.22}px;color:rgba(255,255,255,.8)">assets/bidpak-logo.png goes here</div>`;
}

const glows = `background:
  radial-gradient(ellipse 55% 60% at 18% 22%, rgba(40,120,255,.55), transparent 70%),
  radial-gradient(ellipse 50% 55% at 85% 80%, rgba(0,170,255,.40), transparent 70%),
  radial-gradient(ellipse 40% 40% at 60% 10%, rgba(80,90,255,.30), transparent 70%),
  ${B.navy};`;

export function introHtml(w: number, h: number, title: string, logoSrc: string | null, series: string = B.showName) {
  const s = Math.min(w, h) / 1080;
  return `<div style="width:${w}px;height:${h}px;${glows};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${36 * s}px;text-align:center;padding:0 ${80 * s}px">
    ${logo(logoSrc, 230 * s)}
    <div style="font-size:${Math.min(118 * s, w * 0.088)}px;font-weight:800;letter-spacing:-1px;color:#fff;line-height:1;white-space:nowrap">${esc(series)}</div>
    <div style="font-size:${64 * s}px;font-weight:700;font-style:italic;color:${B.yellow};line-height:1.15">${esc(episodeLine(title, series))}</div>
    <div style="width:${200 * s}px;height:${8 * s}px;border-radius:4px;background:${B.red}"></div>
  </div>`;
}

export function outroHtml(w: number, h: number, cta: string, logoSrc: string | null, series?: string) {
  const s = Math.min(w, h) / 1080;
  return `<div style="width:${w}px;height:${h}px;${glows};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${56 * s}px;text-align:center;padding:0 ${80 * s}px">
    ${logo(logoSrc, 300 * s)}
    ${series ? `<div style="font-size:${60 * s}px;font-weight:800;color:#fff;line-height:1.1">${esc(series)}</div>` : ""}
    <div style="font-size:${76 * s}px;font-weight:800;color:#fff;line-height:1.15">${esc(cta).replace(/bidpak\.com/i, `<span style="color:${B.yellow}">bidpak.com</span>`)}</div>
  </div>`;
}

/** Full-frame transparent PNG with one caption card. bottomY = bottom edge of card. */
export function captionHtml(w: number, h: number, c: Caption | null, o: { fontSize: number; centerY?: number; bottomY?: number }) {
  if (!c) return `<div style="width:${w}px;height:${h}px"></div>`;
  const hl = new Set(c.highlights.map(x => x.toLowerCase()));
  const line = (l: string) => l.split(" ").map(word => {
    const bare = word.replace(/[.,!?;:]+$/, "").toLowerCase();
    return hl.has(bare) ? `<span style="color:${B.yellow}">${esc(word)}</span>` : esc(word);
  }).join(" ");
  const pos = o.bottomY != null ? `top:auto;bottom:${h - o.bottomY}px` : `top:${o.centerY}px;transform:translate(-50%,-50%)`;
  const tx = o.bottomY != null ? "transform:translateX(-50%);" : "";
  return `<div style="position:relative;width:${w}px;height:${h}px">
    <div style="position:absolute;left:50%;${pos};${tx}background:rgba(11,26,69,.85);border-radius:${o.fontSize * 0.45}px;padding:${o.fontSize * 0.28}px ${o.fontSize * 0.6}px;font-size:${o.fontSize}px;font-weight:800;line-height:1.22;text-align:center;white-space:nowrap;color:#fff;box-shadow:0 4px 18px rgba(0,0,0,.25)">
      ${c.lines.map(line).join("<br>")}
    </div></div>`;
}

/** White circle on black: alpha mask for the bubble. */
export function maskHtml(d: number) {
  return `<div style="width:${d}px;height:${d}px;background:#000"><div style="width:${d}px;height:${d}px;border-radius:50%;background:#fff"></div></div>`;
}

/** Ring + soft drop shadow, transparent centre. pad = extra space around the circle. */
export function ringHtml(d: number, pad: number, ring = 6) {
  return `<div style="width:${d + 2 * pad}px;height:${d + 2 * pad}px;padding:${pad}px">
    <div style="width:${d}px;height:${d}px;border-radius:50%;border:${ring}px solid #fff;box-shadow:0 8px 22px rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.08)"></div></div>`;
}

export function verticalBgHtml(shortTitle: string, logoSrc: string | null, series: string = B.showName) {
  return `<div style="width:1080px;height:1920px;background:${B.navy};position:relative">
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 70% 25% at 50% 100%, rgba(40,120,255,.28), transparent 70%)"></div>
    <div style="height:260px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border-bottom:6px solid ${B.red};position:relative">
      <div style="font-size:62px;font-weight:800;color:#fff;line-height:1">${esc(series)}</div>
      <div style="font-size:50px;font-weight:700;font-style:italic;color:${B.yellow};line-height:1.1;text-align:center;padding:0 40px">${esc(shortTitle)}</div>
    </div>
    ${logoSrc ? `<img src="${logoSrc}" style="position:absolute;right:28px;bottom:28px;height:96px;filter:drop-shadow(0 3px 8px rgba(0,0,0,.35))">` : ""}
  </div>`;
}

export function thumbnailHtml(frameSrc: string, title: string, faceSrc: string | null, series: string = B.showName) {
  return `<div style="width:1280px;height:720px;position:relative;background:url(${frameSrc}) center/cover">
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,26,69,0) 30%,rgba(11,26,69,.35))"></div>
    ${faceSrc ? `<img src="${faceSrc}" style="position:absolute;right:48px;top:40px;width:330px;height:330px;border-radius:50%;border:9px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.45);object-fit:cover">` : ""}
    <div style="position:absolute;left:0;right:0;bottom:0;padding:30px 56px 38px;background:${B.navy};border-top:10px solid ${B.red}">
      <div style="font-size:36px;font-weight:800;color:${B.yellow};margin-bottom:4px">${esc(series)}</div>
      <div style="font-size:80px;font-weight:900;color:#fff;line-height:1.02;letter-spacing:-1px">${esc(episodeLine(title, series))}</div>
    </div></div>`;
}

/** Stand-in BidPak screen for compositor tests before real recordings exist. */
export function standInScreenHtml() {
  const row = (a: string, b: string) => `<div style="display:flex;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #e5e8ef"><span>${a}</span><span style="color:#556">${b}</span></div>`;
  return `<div style="width:1920px;height:1080px;background:#f3f5f9;color:#1d2433;font-size:22px;position:relative">
    <div style="height:70px;background:${B.navy};color:#fff;display:flex;align-items:center;padding:0 30px;font-weight:700;font-size:24px">Stand-in screen (real BidPak recording goes here)</div>
    <div style="position:absolute;left:300px;top:150px;width:1200px;height:800px;background:#fff;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.08)">
      <div style="padding:22px 18px;font-weight:800;font-size:28px">Assemblies: Service</div>
      ${row("Meter base", "1 ea")}${row("Main panel", "1 ea")}${row("Breakers", "12 ea")}${row("Grounding", "1 lot")}
      ${row("Service entrance run", "40 ft")}${row("Meter relocation (work package)", "1 ea")}${row("Permit and inspection", "1 lot")}
      ${row("Utility coordination", "1 lot")}${row("Surge protector (option)", "1 ea")}
    </div>
    <div style="position:absolute;left:1180px;top:640px;width:690px;height:380px;background:#fff;border:3px solid ${B.red};border-radius:10px;padding:26px;font-size:30px">
      <div style="font-weight:800;margin-bottom:18px">Totals area</div>
      <div>Material ........ $0,000</div><div>Labor ............ $0,000</div><div style="font-weight:800;margin-top:14px">Total ............ $0,000</div>
    </div></div>`;
}

/** Full-frame 1920x1080 graphic. shown = how many items are visible; the newest fades in with fresh (0..1). */
export function graphicHtml(g: { layout?: string; kicker?: string; title: string; items: { text: string; sub?: string }[] }, shown: number, fresh: number) {
  const layout = g.layout ?? "list";
  const op = (i: number) => (i < shown - 1 ? 1 : i === shown - 1 ? fresh : 0);
  const lift = (i: number) => (i === shown - 1 ? (1 - fresh) * 24 : 0);
  const newest = (i: number) => i === shown - 1;
  const head = `${g.kicker ? `<div style="font-size:34px;font-weight:800;letter-spacing:3px;text-transform:uppercase;color:${B.yellow};margin-bottom:14px">${esc(g.kicker)}</div>` : ""}
    <div style="font-size:${layout === "quote" ? 50 : 70}px;font-weight:800;line-height:1.08;color:#fff">${esc(g.title)}</div>
    <div style="width:150px;height:8px;border-radius:4px;background:${B.red};margin:28px 0 ${layout === "quote" ? 30 : 44}px"></div>`;
  let body = "";
  if (layout === "columns") {
    body = `<div style="display:flex;gap:34px">${g.items.map((it, i) => `
      <div style="flex:1;opacity:${op(i)};transform:translateY(${lift(i)}px);background:rgba(255,255,255,.08);border:3px solid ${newest(i) ? B.yellow : "rgba(255,255,255,.18)"};border-radius:26px;padding:40px 36px;min-height:330px">
        <div style="font-size:50px;font-weight:800;color:${B.yellow};line-height:1.1">${esc(it.text)}</div>
        ${it.sub ? `<div style="font-size:36px;font-weight:600;color:#fff;line-height:1.3;margin-top:22px">${esc(it.sub)}</div>` : ""}
      </div>`).join("")}</div>`;
  } else if (layout === "quote") {
    body = `<div style="position:relative;padding-left:44px;border-left:10px solid ${B.yellow}">${g.items.map((it, i) => `
      <span style="opacity:${Math.max(op(i), 0.0)};font-size:46px;font-weight:${newest(i) ? 800 : 600};line-height:1.42;color:${newest(i) ? "#fff" : "rgba(255,255,255,.82)"}">${esc(it.text)} </span>`).join("")}</div>`;
  } else {
    const check = layout === "checklist";
    body = `<div style="display:flex;flex-direction:column;gap:${g.items.length > 4 ? 18 : 26}px">${g.items.map((it, i) => `
      <div style="display:flex;align-items:center;gap:30px;opacity:${op(i)};transform:translateX(${lift(i)}px)">
        <div style="flex:none;width:${g.items.length > 4 ? 74 : 86}px;height:${g.items.length > 4 ? 74 : 86}px;border-radius:50%;background:${newest(i) ? B.yellow : "rgba(255,255,255,.14)"};color:${newest(i) ? B.navy : "#fff"};display:flex;align-items:center;justify-content:center;font-size:${check ? 46 : 40}px;font-weight:800">${check ? "&#10003;" : i + 1}</div>
        <div><div style="font-size:${g.items.length > 4 ? 44 : 50}px;font-weight:800;line-height:1.12;color:#fff">${esc(it.text)}</div>
        ${it.sub ? `<div style="font-size:${g.items.length > 4 ? 31 : 34}px;font-weight:500;line-height:1.25;color:rgba(255,255,255,.78);margin-top:6px">${esc(it.sub)}</div>` : ""}</div>
      </div>`).join("")}</div>`;
  }
  // Bottom 190 px stay clear for captions; content keeps left of the bubble corner.
  return `<div style="width:1920px;height:1080px;${glows};padding:${g.items.length > 4 ? 64 : 92}px 330px 190px 130px;display:flex;flex-direction:column;justify-content:center">${head}${body}</div>`;
}
