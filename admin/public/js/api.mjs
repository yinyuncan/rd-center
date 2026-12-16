/**
 * js/api.mjs — 基础工具:DOM 选取/转义/toast/fetch
 */
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

export function toast(msg, ms=2600) { const t=$("toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("show"), ms); }

export async function api(p, opts) {
  const r = await fetch(p, opts);
  const j = await r.json().catch(()=>({}));
  if (!r.ok) throw Object.assign(new Error(j.message || j.error || r.status), {status: r.status, payload: j});
  return j;
}