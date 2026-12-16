/**
 * lib/routes/fsbrowse.mjs — GET /api/list-dirs + GET /api/detect-repo(新增仓库选路径用)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { json } from "../http.mjs";
import { HOME } from "../config.mjs";

const resolvePath = (q) => path.resolve((q || "").replace(/^~(?=\/|$)/, HOME));

export function handle(req, res, url) {
  // GET /api/list-dirs?p=<绝对路径> — 目录浏览器
  if (req.method === "GET" && url.pathname === "/api/list-dirs") {
    const p = resolvePath(url.searchParams.get("p") || HOME);
    let st;
    try { st = fs.statSync(p); } catch { return json(res, 400, { error: "路径不存在: " + p }); }
    if (!st.isDirectory()) return json(res, 400, { error: "不是目录: " + p });
    let items;
    try { items = fs.readdirSync(p, { withFileTypes: true }); }
    catch (e) { return json(res, 403, { error: "无法读取该目录: " + e.message, path: p }); }
    const dirs = items.filter(e => e.isDirectory() && !e.name.startsWith("."))
      .map(e => e.name).sort()
      .slice(0, 400);
    return json(res, 200, {
      path: p,
      parent: path.dirname(p) !== p ? path.dirname(p) : null,
      dirs,
      has_git: fs.existsSync(path.join(p, ".git")),
      home: HOME,
    });
  }

  // GET /api/detect-repo?p=<本地路径> — git remote → 仓库全名
  if (req.method === "GET" && url.pathname === "/api/detect-repo") {
    const p = resolvePath(url.searchParams.get("p"));
    if (!p || !fs.existsSync(path.join(p, ".git")))
      return json(res, 200, { found: false, message: "该目录不是 git 仓库(没有 .git)" });
    let remoteUrl = "";
    for (const rn of ["origin", "upstream"]) {
      try {
        remoteUrl = execFileSync("git", ["-C", p, "remote", "get-url", rn],
          { timeout: 5000, encoding: "utf8" }).trim();
        if (remoteUrl) break;
      } catch { /* 没有这个 remote,试下一个 */ }
    }
    if (!remoteUrl) return json(res, 200, { found: false, message: "git 仓库存在,但没有配置任何 remote" });
    const m = /github\.com[:/]+([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(remoteUrl);
    const repo = m ? m[1] + "/" + m[2].replace(/\.git$/, "") : null;
    return json(res, 200, {
      found: !!repo, repo, remote_url: remoteUrl,
      message: repo ? null : `remote 不是 GitHub 地址(${remoteUrl}),请手填仓库全名`,
    });
  }
}
