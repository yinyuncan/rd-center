/**
 * js/forms.mjs — 需求表单/仓库表单/目录选择器/贴图上传
 * 渲染出来的 HTML 里 onclick="window.xxx(...)" 调的就是这里导出的函数,
 * 由 app.mjs 统一挂到 window 上。弹窗容器/显隐归 modal.mjs。
 */
import { $, esc, toast, api } from "./api.mjs";
import { getState, load } from "./store.mjs";
import { formRow } from "./ui.mjs";
import { showModal, closeModal } from "./modal.mjs";

// ── 需求表单 ─────────────────────────────────────────────
export function openTask(existing) {
  const S = getState();
  const t = existing || {};
  const repos = (S.repos.data||[]).filter(r=>r.enabled);
  const repoOpts = repos.map(r=>`<option value="${esc(r.repo)}" ${t.repo===r.repo?"selected":""}>${esc(r.repo)}${r.enabled?"":" (未启用)"}</option>`).join("");
  showModal(`
    <h3>${existing?"编辑需求 "+esc(t.task_id):"新增需求"}</h3>
    <div class="row">
      <div>${formRow("标题 *", `<input id="f-title" value="${esc(t.title||"")}" style="width:100%">`)}</div>
      <div>${formRow("仓库 *", `<select id="f-repo" style="width:100%">${repoOpts}</select>`)}</div>
    </div>
    ${formRow("需求描述 *(可直接 Ctrl/⌘-V 粘贴截图)", `<textarea id="f-req">${esc(t.requirement||"")}</textarea>
      <div class="img-prev" id="f-req-prev"></div>
      <div class="req-hint">支持粘贴图片(自动存到 uploads/ 并以 markdown 图片引用插入)。</div>`)}
    <div class="row">
      <div>${formRow("优先级", `<select id="f-pri">${["P0","P1","P2","P3"].map(p=>`<option ${t.priority===p?"selected":""}>${p}</option>`).join("")}</select>`)}</div>
      <div>${formRow("状态", `<select id="f-status">${["ready to go","in progress","blocked","done"].map(s=>`<option ${t.status===s?"selected":""}>${s}</option>`).join("")}</select>`)}</div>
      <div>${formRow("可开工 to_go", `<select id="f-togo"><option value="yes" ${t.to_go==="yes"?"selected":""}>yes</option><option value="no" ${t.to_go==="no"?"selected":""}>no</option></select>`)}</div>
      <div>${formRow("合并方式", `<select id="f-merge"><option value="auto" ${t.merge!=="manual"?"selected":""}>自动合并</option><option value="manual" ${t.merge==="manual"?"selected":""}>人工合并</option></select>`)}</div>
    </div>
    ${formRow("验收标准(可执行/可观察,分号或换行分隔)", `<textarea id="f-ver">${esc(t.verification||"")}</textarea>`)}
    <div class="foot">
      <button class="btn" onclick="window.closeModal()">取消</button>
      <button class="btn pri" onclick="window.saveTask(${existing?"'"+esc(t.task_id)+"'":"null"})">保存</button>
    </div>`);
  bindPaste($("f-req"));
}

// ── 需求描述贴图 ─────────────────────────────────────────
function bindPaste(ta) {
  const prev = $("f-req-prev");
  const refresh = () => { // 从 requirement 文本抽出已贴图片做缩略预览
    prev.innerHTML = (ta.value.match(/!\[[^\]]*\]\((uploads\/[^)]+)\)/g) || [])
      .map(m => { const u = /uploads\/[^)]+/.exec(m)[0];
        return `<a href="/api/${u}" target="_blank"><img src="/api/${u}" title="${esc(u)}"></a>`; })
      .join("");
  };
  refresh();
  ta.addEventListener("paste", async (e) => {
    const items = [...(e.clipboardData?.items || [])].filter(i => i.type.startsWith("image/"));
    if (!items.length) return;
    e.preventDefault();
    for (const it of items) {
      const blob = it.getAsFile();
      if (!blob) continue;
      toast("正在上传图片…", 8000);
      try {
        const r = await fetch("/api/upload", { method: "POST",
          headers: { "Content-Type": it.type }, body: blob });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.status);
        // 光标处插入 markdown 图片引用,前后空行保证 markdown 渲染
        const pos = ta.selectionStart ?? ta.value.length;
        const ins = `\n\n![截图](uploads/${j.file.split("/").pop()})\n\n`;
        ta.value = ta.value.slice(0, pos) + ins + ta.value.slice(ta.selectionEnd ?? pos);
        ta.selectionStart = ta.selectionEnd = pos + ins.length;
        toast("图片已插入: " + j.file);
      } catch (err) { toast("图片上传失败: " + err.message); }
    }
    refresh();
  });
  ta.addEventListener("input", refresh);
}

export async function saveTask(id) {
  const S = getState();
  const title = $("f-title").value.trim(), repo = $("f-repo").value,
        requirement = $("f-req").value.trim(), verification = $("f-ver").value.trim();
  if (!title || !repo || !requirement || !verification) return toast("标题/仓库/需求描述/验收标准都是必填");
  const list = JSON.parse(JSON.stringify(S.backlog.data || []));
  const now = new Date().toISOString();
  if (id) {
    const t = list.find(x => x.task_id === id);
    if (!t) return toast("找不到 " + id);
    Object.assign(t, { title, repo, requirement, priority: $("f-pri").value,
      status: $("f-status").value, to_go: $("f-togo").value, verification,
      merge: $("f-merge").value, updated_at: now });
    if (t.status === "done" && !t.done_at) t.done_at = now;
  } else {
    const nid = (await api("/api/next-task-id")).task_id;
    list.push({ task_id: nid, repo, title, requirement, source: "所有者(后台)",
      priority: $("f-pri").value, to_go: $("f-togo").value, status: $("f-status").value,
      verification, merge: $("f-merge").value, updated_at: now, done_at: null });
  }
  try {
    await api("/api/backlog", { method: "PUT", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ data: list, mtime: S.backlog.mtime }) });
    closeModal(); toast("已保存 — PM 巡检(≤15 分钟)会自动认领 ready to go 的任务");
    await load();
  } catch (e) {
    if (e.status === 409) {
      if (confirm("bot 刚写过台账,为免覆盖它的更新,请点确定刷新页面后再改。\n\n你的本次修改未保存。")) { closeModal(); await load(); }
    } else toast("保存失败: " + e.message);
  }
}

export async function delTask(id) {
  const S = getState();
  if (!confirm(`确认删除需求 ${id}?\n(写前有自动备份,可在 backups/ 找回)`)) return;
  const list = (S.backlog.data || []).filter(t => t.task_id !== id);
  try {
    await api("/api/backlog", { method: "PUT", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ data: list, mtime: S.backlog.mtime }) });
    toast("已删除 " + id); await load();
  } catch (e) { toast("删除失败: " + e.message + (e.status===409?"(bot 刚写过,请刷新重试)":"")); }
}

// ── 仓库表单 ─────────────────────────────────────────────
export function openRepo(existing, idx) {
  const r = existing || {};
  showModal(`
    <h3>${existing?"编辑仓库":"新增仓库"}</h3>
    ${formRow("仓库全名(owner/name)*", `<input id="r-name" value="${esc(r.repo||"")}" placeholder="yinyuncan/my-repo" style="width:100%">`)}
    ${formRow("本地路径 *", `<div style="display:flex;gap:8px"><input id="r-path" value="${esc(r.local_path||"")}" placeholder="/Volumes/..." style="flex:1">
      <button class="btn" type="button" onclick="window.openFolderPicker()">选择本地路径…</button></div>
      <div class="req-hint" id="r-path-hint">${r.local_path?"":"选目录或手填路径后自动检测 git remote"}</div>`)}
    <div class="row">
      <div>${formRow("默认分支", `<input id="r-branch" value="${esc(r.default_branch||"main")}" style="width:100%">`)}</div>
      <div>${formRow("Orca repo id(选填 — 不填也能建 worktree,按本地路径)", `<input id="r-orca" value="${esc(r.orca_repo_id||"")}" placeholder="选填" style="width:100%">`)}</div>
    </div>
    ${formRow("备注", `<input id="r-note" value="${esc(r.note||"")}" style="width:100%">`)}
    ${formRow("接入流水线", `<label style="display:inline;font-size:13px;color:var(--ink)"><input type="checkbox" id="r-en" ${r.enabled!==false?"checked":""}> enabled(bot 可接该仓库的任务)</label>`)}
    <div class="foot">
      <button class="btn" onclick="window.closeModal()">取消</button>
      <button class="btn pri" onclick="window.saveRepo(${idx ?? "null"})">保存</button>
    </div>`);
}

// ── 本地路径目录浏览器 + git 检测 ────────────────────────
export async function openFolderPicker() {
  const start = $("r-path").value.trim() || "";
  // 覆盖在 modal 里的浏览器层
  const layer = document.createElement("div");
  layer.className = "fbrowser";
  $("modal").appendChild(layer);
  const close = () => layer.remove();
  let curInfo = null;
  async function go(p) {
    layer.innerHTML = `<div class="fb-head"><b>选择本地路径</b>
      <span class="fb-path muted">${esc(p)}</span>
      <button class="btn sm" id="fb-x">×</button></div>
      <div class="fb-list" id="fb-list"><div class="empty">加载中…</div></div>
      <div class="fb-foot">
        <button class="btn" id="fb-up">上一级</button>
        <button class="btn" id="fb-cancel">取消</button>
        <button class="btn pri" id="fb-pick">选这个目录</button>
      </div>`;
    layer.querySelector("#fb-x").onclick = close;
    layer.querySelector("#fb-cancel").onclick = close;
    layer.querySelector("#fb-up").onclick = () => { if (curInfo?.parent) go(curInfo.parent); };
    layer.querySelector("#fb-pick").onclick = async () => {
      if (!curInfo) return;
      $("r-path").value = curInfo.path;
      close();
      await detectRepoName();
    };
    try {
      curInfo = await api("/api/list-dirs?p=" + encodeURIComponent(p || ""));
    } catch (e) {
      layer.querySelector("#fb-list").innerHTML = `<div class="empty">${esc(e.message)}</div>`;
      return;
    }
    layer.querySelector(".fb-path").textContent = curInfo.path;
    layer.querySelector("#fb-list").innerHTML =
      (curInfo.parent != null ? `<div class="fb-item" data-go="${esc(curInfo.parent)}">📁 ..(上一级)</div>` : "") +
      curInfo.dirs.map(d => {
        const full = curInfo.path === "/" ? "/" + d : curInfo.path + "/" + d;
        return `<div class="fb-item" data-go="${esc(full)}"><span>📁 ${esc(d)}</span></div>`;
      }).join("") || `<div class="empty">空目录</div>`;
    layer.querySelectorAll(".fb-item").forEach(el => el.onclick = () => go(el.dataset.go));
  }
  await go(start);
}

export async function detectRepoName() {
  const p = $("r-path").value.trim(), hint = $("r-path-hint");
  if (!p) return;
  hint.textContent = "检测 git remote…";
  try {
    const j = await api("/api/detect-repo?p=" + encodeURIComponent(p));
    if (j.found && j.repo) {
      if (!$("r-name").value.trim()) $("r-name").value = j.repo;
      hint.innerHTML = `✓ git remote → <b>${esc(j.repo)}</b>${j.remote_url ? ` <span class="muted">(${esc(j.remote_url)})</span>` : ""} — 已自动填写仓库全名`;
    } else {
      hint.innerHTML = `<span style="color:var(--warn)">${esc(j.message || "未能识别 GitHub 仓库全名,请手填")}</span>`;
    }
  } catch (e) { hint.textContent = "检测失败: " + e.message; }
}

export async function saveRepo(idx) {
  const S = getState();
  const repo = $("r-name").value.trim(), local_path = $("r-path").value.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast("仓库全名格式应为 owner/name");
  if (!local_path) return toast("本地路径必填");
  const list = JSON.parse(JSON.stringify(S.repos.data || []));
  const item = { repo, local_path, default_branch: $("r-branch").value.trim() || "main",
    orca_repo_id: $("r-orca").value.trim() || undefined,
    enabled: $("r-en").checked, note: $("r-note").value.trim() };
  if (idx !== null) list[idx] = item; else list.push(item);
  try {
    await api("/api/repos", { method: "PUT", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ data: list, mtime: S.repos.mtime }) });
    closeModal(); toast("仓库已保存"); await load();
  } catch (e) {
    if (e.status === 409) { if (confirm("文件刚被修改,请刷新后再试。本次未保存。")) { closeModal(); await load(); } }
    else toast("保存失败: " + e.message);
  }
}

export async function toggleRepo(i) {
  const S = getState();
  const list = JSON.parse(JSON.stringify(S.repos.data || []));
  list[i].enabled = !list[i].enabled;
  try {
    await api("/api/repos", { method: "PUT", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ data: list, mtime: S.repos.mtime }) });
    await load();
    toast(list[i].repo + (list[i].enabled ? " 已接入流水线" : " 已摘出流水线"));
  } catch (e) { toast("失败: " + e.message); await load(); }
}

export async function delRepo(i) {
  const S = getState();
  const r = (S.repos.data||[])[i];
  if (!confirm(`确认从清单删除 ${r.repo}?\n(只影响台账清单,不动仓库本身)`)) return;
  const list = (S.repos.data || []).filter((_,j) => j !== i);
  try {
    await api("/api/repos", { method: "PUT", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ data: list, mtime: S.repos.mtime }) });
    toast("已删除"); await load();
  } catch (e) { toast("失败: " + e.message); }
}

export function editTask(id) { const S = getState(); const t = (S.backlog.data||[]).find(x=>x.task_id===id); if (t) openTask(t); }
export function editRepo(i) { const S = getState(); openRepo((S.repos.data||[])[i], i); }

export function initForms() {
  // 手动输入路径后失焦/修改也尝试检测
  document.addEventListener("change", (e) => {
    if (e.target?.id === "r-path" && e.target.value.trim()) detectRepoName();
  });
}