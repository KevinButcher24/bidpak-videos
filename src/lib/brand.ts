// BidPak brand rules — single source of truth for every stage.
export const BRAND = {
  name: "BidPak",
  red: "#fe4f4b",
  yellow: "#f1b93d",
  white: "#ffffff",
  navy: "#0b1a45",
  // HeyGen green-screen background used for avatar renders.
  keyGreen: "0x00B140",
  font: "Inter",
  showName: "How To Bid That?",
  defaultCta: "Try it free at bidpak.com",
};

// Spoken form -> on-screen shorthand. Applied to captions only (never to the voice).
// Episodes can add their own with `caption_rewrites:` in episode.yaml.
export const DEFAULT_CAPTION_REWRITES: Record<string, string> = {
  "two hundred amp": "200A",
  "one hundred amp": "100A",
  "one hundred fifty amp": "150A",
  "four hundred amp": "400A",
  "sixty amp": "60A",
  "fifty amp": "50A",
  "forty amp": "40A",
  "thirty amp": "30A",
  "level two": "Level 2",
};

/** Enforce brand spelling and the no-inch-mark rule on any on-screen text. */
export function brandText(s: string): string {
  return s
    .replace(/\bbid\s*-?\s*pak\b/gi, "BidPak")
    .replace(/(\d)\s*(?:"|”|″|'')/g, "$1 Inch")
    .replace(/\binch(es)?\b/gi, (_m, p) => (p ? "Inches" : "Inch"))
    .replace(/["“”″]/g, "");
}
