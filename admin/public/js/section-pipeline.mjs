/**
 * js/section-pipeline.mjs — 流水线监控 section:角色卡 + 7 列看板 + devlog 明细
 */
import { $, esc } from "./api.mjs";
import { statusBadge } from "./ui.mjs";

export const html = `
<section>
  <h2><span class="ico">🚦</span>流水线监控 <span class="muted" style="font-size:12px;font-weight:400">只读 · bot 领地</span></h2>
  <div class="roles" id="roles-box"></div>
  <div class="board-wrap"><div class="board" id="board-box"></div></div>
  <div id="devlog-box" style="padding: 0 18px 14px;"></div>
</section>`;

export function render(S) {
  renderRoles(S);
  renderDevlog(S);
}

function renderRoles(S) {
  const ICON = { "项目经理":"🧭", "需求管家":"📝", "设计师":"🎨", "开发者":"⚒️", "GitHub监视员":"🛰", "QA":"🔬" };
  const STAGE = { designing:"出方案中", coding:"开发中", verifying:"验收中" };
  const roles = S["team-status"].data || [];
  $("roles-box").innerHTML = roles.map(r => {
    const busy = r.availability === "busy";
    return `
    <div class="role ${busy?"busy":""}">
      <div class="ava">${ICON[r.role]||"🤖"}</div>
      <div style="min-width:0">
        <div class="rn">${esc(r.role)} <span class="badge ${busy?"b-busy":"b-idle"}">${busy?"busy":"idle"}</span></div>
        <div class="rt">${busy
          ? `${esc(r.ongoing_task_id||"—")} · ${esc(STAGE[r.status] || r.status || "—")}`
          : "空闲"}</div>
      </div>
    </div>`;}).join("");
}

function renderDevlog(S) {
  const dev = S.devlog.data || [];
  const byId = Object.fromEntries((S.backlog.data||[]).map(t=>[t.task_id,t]));
  const roles = S["team-status"].data || [];

  // ── 看板:7 列状态 ──
  const COLS = [
    { key:"In design",       label:"设计方案",  dot:"#4f46e5", hint:"PM 已认领,设计师出方案" },
    { key:"in dev",          label:"开发中",    dot:"#d97706", hint:"开发者 worktree 实现中" },
    { key:"In verification", label:"验收中",    dot:"#7c3aed", hint:"QA 验证中" },
    { key:"bug fixing",      label:"修复返工",  dot:"#dc2626", hint:"QA 退回,开发者修复" },
    { key:"PR filed",        label:"待合并",    dot:"#9333ea", hint:"PR 已提,等所有者合并" },
    { key:"merged",          label:"已合并",    dot:"#059669", hint:"人工合并完成" },
    { key:"done",            label:"已归档",    dot:"#64748b", hint:"PM 已归档进 backlog" },
  ];
  const cells = Object.fromEntries(COLS.map(c=>[c.key,[]]));
  for (const d of dev) (cells[d.status] || cells["done"]).push(d);
  // 归档列显示最近 6 条,其余列全量
  if (cells["done"].length > 6) cells["done"] = cells["done"].slice(-6);

  const badge = (s) => statusBadge(s);
  $("board-box").innerHTML = COLS.map(c => {
    const list = cells[c.key];
    const cards = list.length ? list.map(d => {
      const bt = byId[d.task_id] || {};
      const bl = bt.to_go === "no" || bt.status === "blocked";
      const pr = d.pr_id ? `<a href="https://github.com/${esc(d.repo||"")}/pull/${d.pr_id}" target="_blank" style="color:#7c3aed;font-weight:600">#${esc(String(d.pr_id))}</a>` : "";
      const since = d.merged_at ? esc(d.merged_at.slice(0,10)) : "";
      return `<div class="bcard" style="${bl?"opacity:.62":""}" title="${esc(bt.title||"")}\nworktree: ${esc(d.worktree||"—")}">
        <div class="t"><b>${esc(d.task_id)}</b>${pr}${bl?'<span class="chip" style="background:#fee2e2;color:#dc2626">暂停</span>':""}</div>
        <div class="title">${esc(bt.title||"(需求已删除)")}</div>
        <div class="meta">
          <span class="chip">${esc((d.repo||"—").split("/").pop())}</span>
          <span>${esc(d.worktree?d.worktree.split("/").pop():"")}</span>
          <span style="margin-left:auto">${since}</span>
        </div>
      </div>`;}).join("") : `<div class="bempty">—</div>`;
    return `<div class="bcol" style="border-top-color:${c.dot}">
      <div class="bcol-head" title="${esc(c.hint)}">
        <span class="sdot" style="background:${c.dot}"></span>${esc(c.label)}
        <span class="cnt">${list.length}</span>
      </div>
      <div class="bcol-body">${cards}</div>
    </div>`;
  }).join("") +
  (function(){
    const blocked = dev.filter(d => d.status !== "merged" && d.status !== "done" &&
      ((byId[d.task_id]||{}).to_go === "no" || (byId[d.task_id]||{}).status === "blocked"));
    const waiting = roles.filter(r => r.availability === "busy" && !r.ongoing_task_id);
    const devById = Object.fromEntries(dev.map(d => [d.task_id, d]));
    // 角色 busy 且 ongoing 任务已在 devlog 里 merged/done —— 角色没复位
    const stale = roles.filter(r => r.availability === "busy" && r.ongoing_task_id &&
      devById[r.ongoing_task_id] && ["merged","done"].includes(devById[r.ongoing_task_id].status));
    // backlog 标 in progress 但 devlog 里找不到 —— 认领后 devlog 漏写
    const orphan = (S.backlog.data||[]).filter(t => t.status === "in progress" && !devById[t.task_id]);
    const msgs = [
      ...blocked.map(d => `${esc(d.task_id)}@${esc((d.repo||"").split("/").pop())} 处于 ${esc(d.status)},但 backlog 标记暂停/blocked — 流水线不会推进,需恢复 to_go=yes`),
      ...waiting.map(r => `${esc(r.role)} 标记 busy 但没有 ongoing_task_id — 状态不一致,可让该角色自查复位`),
      ...stale.map(r => `${esc(r.role)} 标 busy 在 ${esc(r.ongoing_task_id)},但该任务已 ${esc(devById[r.ongoing_task_id].status)} —— ${esc(r.role)}该复位自己一行了`),
      ...orphan.map(t => `${esc(t.task_id)} 在 backlog 是 in progress,但 devlog 里没有对应记录 —— PM 认领时漏写 devlog`),
    ];
    return msgs.length ? `<div class="blocked-strip">⚠ ${msgs.join("<br>⚠ ")}</div>` : "";
  })();

  // ── 明细表(保留,供看预算/起止时间) ──
  const list = dev.slice().reverse();
  $("devlog-box").innerHTML = list.length ? `<table>
    <tr><th>task_id</th><th>仓库</th><th>阶段</th><th>PR</th><th>worktree</th><th>合并时间</th></tr>
    ${list.map(d => {
      const pr = d.pr_id ? `<a href="https://github.com/${esc(d.repo||"")}/pull/${d.pr_id}" target="_blank">#${d.pr_id}</a>` : '<span class="muted">—</span>';
      return `<tr>
        <td><b>${esc(d.task_id)}</b></td>
        <td class="muted" style="font-size:12px">${esc(d.repo||"")}</td>
        <td>${badge(d.status)}</td>
        <td>${pr}</td>
        <td class="muted" style="font-size:11px">${esc((d.worktree||"—").split("/").pop())}</td>
        <td class="muted" style="font-size:12px">${esc(d.merged_at||"—")}</td>
      </tr>`;}).join("")}
  </table>` : "";
}