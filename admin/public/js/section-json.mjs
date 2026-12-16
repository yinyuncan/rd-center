/**
 * js/section-json.mjs — 原始 JSON 查看 section(标签页 + 只读视图 + 复制)
 */
import { $, toast } from "./api.mjs";
import { getState } from "./store.mjs";

let jtab = "backlog";
const KEYS = ["backlog","repos","team-status","devlog"];

export const html = `
<section>
  <h2><span class="ico">{ }</span>原始 JSON <span class="muted" style="font-size:12px;font-weight:400">只读</span>
    <span class="spacer"></span>
    <button class="btn sm" onclick="window.copyJson()">复制当前</button>
  </h2>
  <div class="tabs" id="jtabs"></div>
  <pre class="json" id="jview"></pre>
</section>`;

export function render(S) {
  $("jtabs").innerHTML = KEYS.map(k =>
    `<div class="tab ${k===jtab?"on":""}" onclick="window.switchTab('${k}')">${k}.json</div>`).join("");
  $("jview").textContent = JSON.stringify(S[jtab].data, null, 2);
}

export function switchTab(k) { jtab = k; render(getState()); }
export function copyJson() {
  const S = getState();
  navigator.clipboard.writeText(JSON.stringify(S[jtab].data, null, 2)).then(()=>toast("已复制 "+jtab+".json"));
}