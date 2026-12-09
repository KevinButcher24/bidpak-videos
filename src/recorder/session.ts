// Logs in once and saves the session so recordings start already signed in.
import fs from "node:fs";
import path from "node:path";
import { chromium, Browser, Page } from "playwright";
import { authFile, VIEW, env } from "./config.js";
import { ROOT } from "../lib/episode.js";

async function onLoginScreen(page: Page) {
  return (await page.locator('input[type="password"]').count()) > 0;
}

export async function login(browser: Browser) {
  const { url, email, password } = env();
  const ctx = await browser.newContext({ viewport: VIEW });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  if (await onLoginScreen(page)) {
    const emailBox = page.getByLabel(/e-?mail|user/i).or(page.locator('input[type="email"], input[name*="email" i], input[autocomplete="username"]')).first();
    await emailBox.fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    // Exact names first, so "Continue with Google" is never picked.
    let submit = page.getByRole("button", { name: /^(continue|log ?in|sign ?in|submit)$/i }).first();
    if (!(await submit.count())) submit = page.getByRole("button", { name: /log ?in|sign ?in|continue|submit/i }).first();
    if (await submit.count()) await submit.click(); else await page.keyboard.press("Enter");
    try {
      await page.waitForFunction(() => !document.querySelector('input[type="password"]'), null, { timeout: 20000 });
    } catch {
      const shot = path.join(ROOT, "discover", "login-failed.png");
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      await page.screenshot({ path: shot });
      await ctx.close();
      throw new Error(`Login didn't work: still on the sign-in screen after 20 s. Check BIDPAK_EMAIL / BIDPAK_PASSWORD in .env. Screenshot: ${shot}`);
    }
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  }
  fs.mkdirSync(path.dirname(authFile()), { recursive: true });
  await ctx.storageState({ path: authFile() });
  await ctx.close();
  console.log("Signed in; session saved.");
}

/** Make sure a saved session exists and still works; logs in again if not. */
export async function ensureSession(browser: Browser) {
  if (fs.existsSync(authFile())) {
    const ctx = await browser.newContext({ viewport: VIEW, storageState: authFile() });
    const page = await ctx.newPage();
    await page.goto(env().url, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    const expired = await onLoginScreen(page);
    await ctx.close();
    if (!expired) return;
    console.log("Saved session expired; signing in again…");
  }
  await login(browser);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch();
  try { await login(browser); } catch (e: any) { console.error(e.message); process.exitCode = 1; } finally { await browser.close(); }
}
