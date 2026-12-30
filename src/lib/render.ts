// Renders HTML snippets to PNG (transparent where the page is transparent) with Chromium.
import fs from "node:fs";
import { BRAND } from "./brand.js";
import { launchBrowser } from "./browser.js";

export interface RenderJob { html: string; width: number; height: number; out: string }

export async function renderPngs(jobs: RenderJob[]) {
  if (!jobs.length) return;
  const browser = await launchBrowser();
  try {
    for (const j of jobs) {
      // A fresh page per graphic: full Chrome doesn't always resize a reused window properly
      // (tall 9:16 backgrounds came out cut short, small masks doubled). Never under 800 px.
      const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: Math.max(j.width, 800), height: Math.max(j.height, 800) } });
      await page.setContent(wrap(j.html), { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: j.out, omitBackground: true, clip: { x: 0, y: 0, width: j.width, height: j.height } });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

export function imgData(file: string): string | null {
  if (!fs.existsSync(file)) return null;
  return `data:image/png;base64,${fs.readFileSync(file).toString("base64")}`;
}

function wrap(body: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;background:transparent;overflow:hidden}
  *{box-sizing:border-box}
  body{font-family:"${BRAND.font}","Inter","Liberation Sans",Arial,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
  </style></head><body>${body}</body></html>`;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
