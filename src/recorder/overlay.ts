// Injected into every page: a visible cursor, click ripple, and highlight box (BidPak red).
export const OVERLAY_SCRIPT = `
(() => {
  if (window.__bp) return;
  const RED = "#fe4f4b";
  const css = \`
    #__bp_cursor{position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483647;pointer-events:none;
      transform:translate(-3px,-2px);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));transition:none}
    .__bp_ripple{position:fixed;z-index:2147483646;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;
      border:3px solid \${RED};background:rgba(254,79,75,.25);animation:__bpr .55s ease-out forwards}
    @keyframes __bpr{to{transform:scale(4.2);opacity:0}}
    .__bp_hl{position:fixed;z-index:2147483645;pointer-events:none;border:4px solid \${RED};border-radius:12px;
      box-shadow:0 0 0 4px rgba(254,79,75,.18);opacity:0;transition:opacity .18s ease}
  \`;
  const svg = '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M3 2 L3 24 L9 18.5 L13 27 L17 25.2 L13 16.8 L21 16.8 Z" fill="#fff" stroke="#0b1a45" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  let x = +(sessionStorage.getItem("__bp_x") || 960), y = +(sessionStorage.getItem("__bp_y") || 540);
  let cur;
  const mount = () => {
    if (document.getElementById("__bp_cursor")) return;
    const st = document.createElement("style"); st.textContent = css; document.documentElement.appendChild(st);
    cur = document.createElement("div"); cur.id = "__bp_cursor"; cur.innerHTML = svg;
    document.documentElement.appendChild(cur); place();
  };
  const place = () => { if (cur) cur.style.transform = "translate(" + (x - 3) + "px," + (y - 2) + "px)"; };
  addEventListener("mousemove", e => { x = e.clientX; y = e.clientY; sessionStorage.setItem("__bp_x", x); sessionStorage.setItem("__bp_y", y); place(); }, true);
  addEventListener("mousedown", e => {
    const r = document.createElement("div"); r.className = "__bp_ripple";
    r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
    document.documentElement.appendChild(r); setTimeout(() => r.remove(), 600);
  }, true);
  window.__bp = {
    highlight(rect, ms) {
      const h = document.createElement("div"); h.className = "__bp_hl"; const pad = 8;
      Object.assign(h.style, { left: rect.x - pad + "px", top: rect.y - pad + "px", width: rect.width + 2 * pad + "px", height: rect.height + 2 * pad + "px" });
      document.documentElement.appendChild(h); requestAnimationFrame(() => (h.style.opacity = "1"));
      setTimeout(() => { h.style.opacity = "0"; setTimeout(() => h.remove(), 250); }, ms);
    },
    pos() { return { x, y }; },
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
`;
