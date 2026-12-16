/**
 * js/section-backlog.mjs — 需求池 section:顶栏运行状态 + 筛选 + 表格
 */
import { $, esc } from "./api.mjs";
import { statusBadge } from "./ui.mjs";

export const html = `
<section>
  <h2><span class="ico">📋</span>需求池 <span class="muted" style="font-size:12px;font-weight:400">backlog.json</span>
    <span class="spacer"></span>
    <span class="flt">
      <select id="flt-repo"><option value="">全部仓库</option></select>
      <select id="flt-status"><option value="">全部状态</option><option>ready to go</option><option>in progress</option><option>blocked</option><option>done</option></select>
      <button class="btn pri" onclick="window.openTask()">+ 新增需求</button>
    </span>
  </h2>
  <div id="backlog-box"></div>
</section>`;

export function render(S) {
  renderPipelineState(S);
  renderBacklog(S);
}

function renderPipelineState(S) {
  const roles = S["team-status"].data || [];
  const busy = roles.filter(r => r.availability === "busy");
  const dev = S.devlog.data || [];
  const active = dev.filter(d => !["merged","done"].includes(d.status));
  $("pipe-state").innerHTML = busy.length
    ? `<span class="dot on"></span> 运行中 · ${active.length} 个活动任务(${esc(busy.map(b=>b.role).join("/"))})`
    : `<span class="dot"></span> 空闲`;
}

function renderBacklog(S) {
  const list = (S.backlog.data || []).slice().reverse();
  const fr = $("flt-repo").value, fs = $("flt-status").value;
  // repo 下拉选项
  const repos = [...new Set((S.backlog.data||[]).map(t=>t.repo).filter(Boolean))];
  const sel = $("flt-repo");
  if (sel.options.length - 1 !== repos.length) {
    sel.innerHTML = '<option value="">全部仓库</option>' + repos.map(r=>`<option>${esc(r)}</option>`).join("");
  }
  const rows = list.filter(t => (!fr || t.repo===fr) && (!fs || t.status===fs));
  $("backlog-box").innerHTML = rows.length ? `<table>
    <tr><th>task_id</th><th>仓库</th><th>标题 / 描述</th><th>优先级</th><th>状态</th><th>合并</th><th>验收标准</th><th style="width:110px">操作</th></tr>
    ${rows.map(t => `<tr>
      <td><b>${esc(t.task_id)}</b></td>
      <td class="muted" style="font-size:12px">${esc(t.repo)}</td>
      <td><b>${esc(t.title)}</b><div class="muted" style="font-size:12px;max-width:340px;white-space:pre-wrap">${esc((t.requirement||"").slice(0,140))}${(t.requirement||"").length>140?"…":""}</div></td>
      <td><span class="${esc(t.priority).toLowerCase()}">${esc(t.priority)}</span></td>
      <td>${statusBadge(t.status)}<div class="muted" style="font-size:11px">${t.to_go==="yes"?"可开工":t.to_go==="no"?"暂停":""}</div></td>
      <td>${t.merge==="manual" ? '<span class="badge b-idle" title="所有者人工合并">人工</span>' : '<span class="badge b-ready" title="QA 验收通过后自动 squash 合并">自动</span>'}</td>
      <td class="muted" style="font-size:12px;max-width:220px;white-space:pre-wrap">${esc((t.verification||"").slice(0,100))}${(t.verification||"").length>100?"…":""}</td>
      <td><button class="btn sm" onclick="window.editTask('${esc(t.task_id)}')">改</button>
          <button class="btn sm danger" onclick="window.delTask('${esc(t.task_id)}')">删</button></td>
    </tr>`).join("")}
  </table>` : `<div class="empty">暂无需求 — 点右上「+ 新增需求」,PM 巡检(≤15 分钟)会自动认领</div>`;
}