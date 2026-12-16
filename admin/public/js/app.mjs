/**
 * js/app.mjs — 入口:拼装页面(各 section 的 markup)+ window 桥接 + 轮询。
 * 依赖方向:app → sections/ui/forms/modal/store;store 只被注册回调,不反向 import。
 */
import { $ } from "./api.mjs";
import { setOnLoaded, load } from "./store.mjs";
import * as modal from "./modal.mjs";
import * as sectionBacklog from "./section-backlog.mjs";
import * as sectionRepos from "./section-repos.mjs";
import * as sectionPipeline from "./section-pipeline.mjs";
import * as sectionJson from "./section-json.mjs";
import * as forms from "./forms.mjs";

// ── 拼装骨架 ─────────────────────────────────────────────
const app = $("app");
app.innerHTML = [
  sectionBacklog.html,
  sectionRepos.html,
  sectionPipeline.html,
  sectionJson.html,
].join("\n");
app.insertAdjacentHTML("beforeend", modal.html);   // 蒙层 + toast 容器

// ── 渲染 ─────────────────────────────────────────────────
setOnLoaded((S) => {
  sectionBacklog.render(S);
  sectionRepos.render(S);
  sectionPipeline.render(S);
  sectionJson.render(S);
  $("refresh-info").textContent = "刷新于 " + new Date().toLocaleTimeString();
});

// ── window 桥接(渲染 HTML 里的 onclick 回调)─────────────
Object.assign(window, forms, modal, {
  switchTab: sectionJson.switchTab,
  copyJson: sectionJson.copyJson,
});
modal.init();
forms.initForms();

// ── 启动 ─────────────────────────────────────────────────
(async () => {
  try { await load(); }
  catch (e) {
    // load 失败时 onLoaded 不会触发,渲染一次"加载失败"提示
    $("pipe-state").textContent = "加载失败: " + e.message;
  }
})();
setInterval(() => load().catch(() => {}), 5000);