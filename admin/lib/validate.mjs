/**
 * lib/validate.mjs — backlog / repos 的写入校验(纯函数,返回 {ok} 或 {error})
 */
import fs from "node:fs";

const REPO_RE = /^[\w.-]+\/[\w.-]+$/;

/** 校验 backlog 数组 */
export function validateBacklog(arr) {
  if (!Array.isArray(arr)) return { error: "data 必须是数组" };
  const ids = new Set();
  for (const t of arr) {
    if (!t.task_id) return { error: "每条任务必须有 task_id" };
    if (ids.has(t.task_id)) return { error: `task_id 重复: ${t.task_id}` };
    ids.add(t.task_id);
    if (t.repo && !REPO_RE.test(t.repo))
      return { error: `repo 格式应为 owner/name: ${t.repo}` };
  }
  return { ok: true };
}

/** 校验 repos 数组 */
export function validateRepos(arr) {
  if (!Array.isArray(arr)) return { error: "data 必须是数组" };
  const names = new Set();
  for (const r of arr) {
    if (!REPO_RE.test(r.repo || ""))
      return { error: `repo 格式应为 owner/name: ${r.repo}` };
    if (names.has(r.repo)) return { error: `仓库重复: ${r.repo}` };
    names.add(r.repo);
    if (r.local_path && !fs.existsSync(r.local_path))
      return { error: `本地路径不存在: ${r.local_path}` };
  }
  return { ok: true };
}
