/**
 * lib/routes/backlog.mjs — GET /api/next-task-id + PUT /api/backlog(乐观锁 + 校验 + 备份)
 */
import { json, readJsonBody } from "../http.mjs";
import { mtimeOf, readJson, atomicWrite, backup, nextTaskId } from "../store.mjs";
import { validateBacklog } from "../validate.mjs";

const FILE = "backlog.json";

export async function handle(req, res, url) {
  // GET /api/next-task-id — 起号
  if (req.method === "GET" && url.pathname === "/api/next-task-id") {
    const list = readJson(FILE) || [];
    return json(res, 200, { task_id: nextTaskId(list) });
  }

  // PUT /api/backlog
  if (req.method === "PUT" && url.pathname === "/api/backlog") {
    const payload = await readJsonBody(req);
    if (!payload) return json(res, 400, { error: "bad json" });
    const { data, mtime } = payload;

    // 乐观锁
    const cur = mtimeOf(FILE);
    if (mtime && Math.abs(cur - mtime) > 1) {
      return json(res, 409, {
        error: "conflict",
        message: "文件已被修改(可能是 bot 刚写入)。请刷新页面后重试,你的改动未落盘。",
        current: readJson(FILE),
      });
    }

    const v = validateBacklog(data);
    if (v.error) return json(res, 400, { error: v.error });

    backup(FILE);
    atomicWrite(FILE, JSON.stringify(data, null, 2) + "\n");
    return json(res, 200, { ok: true, mtime: mtimeOf(FILE) });
  }
}
