import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { ROOT } from "../lib/episode.js";

dotenv.config({ path: path.join(ROOT, ".env") });

export const VIEW = { width: 1920, height: 1080 };

/** The BidPak site to use (BIDPAK_URL, default app.bidpak.com). */
export function baseUrl() {
  return (process.env.BIDPAK_URL || "https://app.bidpak.com").replace(/\/$/, "");
}

export function env() {
  const url = baseUrl(), email = process.env.BIDPAK_EMAIL, password = process.env.BIDPAK_PASSWORD;
  if (!url || !email || !password) throw new Error("BIDPAK_EMAIL and BIDPAK_PASSWORD must be set: as variables in the cloud environment's settings, or in a local .env file (see .env.example).");
  return { url: url.replace(/\/$/, ""), email, password };
}

/** Saved sign-in, one per site (so the test app and real BidPak never mix). */
export function authFile() {
  const host = new URL(baseUrl()).host.replace(/[^a-z0-9.]+/gi, "_");
  return path.join(ROOT, ".auth", `${host}.json`);
}

export function hasSession() { return fs.existsSync(authFile()); }
