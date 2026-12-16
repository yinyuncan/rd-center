/**
 * js/section-repos.mjs — 仓库清单 section
 */
import { $, esc } from "./api.mjs";

export const html = `
<section>
  <h2><span class="ico">🗂</span>仓库清单 <span class="muted" style="font-size:12px;font-weight:400">repos.json</span>
    <span class="spacer"></span>
    <button class="btn pri" onclick="window.openRepo()">+ 新增仓库</button>
  </h2>
  <div id="repos-box"></div>
</section>`;

export function render(S) {
  const list = S.repos.data || [];
  $("repos-box").innerHTML = `<div class="cards">${list.map((r,i) => `
    <div class="repo-card" style="${r.enabled?"":"opacity:.6"}">
      <div style="display:flex;align-items:center;gap:10px">
        <div class="glyph">${r.enabled?"📦":"📥"}</div>
        <div style="flex:1;min-width:0">
          <span class="nm">${esc(r.repo)}</span>
          <div class="muted" style="font-size:11.5px">分支 ${esc(r.default_branch||"main")}${r.orca_repo_id?` · id:${esc(r.orca_repo_id.slice(0,8))}…`:""}</div>
        </div>
        <span class="switch ${r.enabled?"on":""}" onclick="window.toggleRepo(${i})" title="enabled"></span>
      </div>
      <div class="pth">${esc(r.local_path||"")}</div>
      ${r.note?`<div class="muted" style="font-size:12px">${esc(r.note)}</div>`:""}
      <div style="margin-top:10px;display:flex;gap:8px">
        <button class="btn sm" onclick="window.editRepo(${i})">编辑</button>
        <button class="btn sm danger" onclick="window.delRepo(${i})">删除</button>
      </div>
    </div>`).join("")}</div>`;
}