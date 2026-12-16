#!/usr/bin/env node
/**
 * server.mjs — R&D Center 管理后台(入口)
 *
 *   http://127.0.0.1:4319
 *
 * 模块化结构:
 *   lib/config.mjs      路径/端口/常量
 *   lib/http.mjs        响应/请求体工具
 *   lib/store.mjs       台账存储层(原子写 + 乐观锁 + 备份)
 *   lib/validate.mjs    backlog/repos 校验
 *   lib/routes/*.mjs    路由(state/backlog/repos/backups/uploads/fsbrowse)
 *   public/             静态前端(index.html + css/ + js/)
 *
 * 并发策略:与 bot 共享同一份 JSON,写入 tmpfile+rename 原子落盘,
 * 乐观锁 409 防覆盖,写前自动备份(保 20 份),devlog/team-status 只读。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { PORT, HOST, PUBLIC, DATA } from "./lib/config.mjs";
import { json } from "./lib/http.mjs";
import * as state from "./lib/routes/state.mjs";
import * as backlog from "./lib/routes/backlog.mjs";
import * as repos from "./lib/routes/repos.mjs";
import * as backups from "./lib/routes/backups.mjs";
import * as uploads from "./lib/routes/uploads.mjs";
import * as fsbrowse from "./lib/routes/fsbrowse.mjs";

// ── 路由表(顺序即匹配优先级;第一个处理的胜出)──
const ROUTES = [state, backlog, repos, backups, uploads, fsbrowse];

async function handleApi(req, res, url) {
  for (const mod of ROUTES) {
    await mod.handle(req, res, url);
    if (res.writableEnded) return; // 路由已写完响应(路由模块可能不返回值,看 res)
  }
  json(res, 404, { error: "no such api" });
}

// ── 静态页 ───────────────────────────────────────────────
let PAGE = null;
const PAGE_PATH = path.join(PUBLIC, "index.html");
function loadPage() {
  try { PAGE = fs.readFileSync(PAGE_PATH, "utf8"); }
  catch (e) {
    PAGE = "<h1>index.html 缺失</h1>";
    console.error("[page]", e.message);
  }
}
loadPage();

// ── server ───────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (url.pathname.startsWith("/api/")) return handleApi(req, res, url);
  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(PAGE);
  }
  // 静态资源:css/ js/
  const fp = path.join(PUBLIC, path.normalize(url.pathname));
  if (fp.startsWith(PUBLIC) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    const ctype = { ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8" }[path.extname(fp)]
      || "application/octet-stream";
    res.writeHead(200, { "Content-Type": ctype, "Cache-Control": "no-store" });
    return res.end(fs.readFileSync(fp));
  }
  res.writeHead(404); res.end("not found");
});

server.listen(PORT, HOST, () => {
  console.log(`[rd-center-admin] listening on http://${HOST}:${PORT}  data=${DATA}`);
});
