/**
 * lib/store.mjs — 台账存储层(与 bot 共享同一份 JSON,并发安全)
 *   - 写入 = tmpfile + rename(同卷原子),bot 不会读到半个 JSON
 *   - 乐观锁: GET 返回 mtime, PUT 带 mtime, 不匹配回 409
 *   - 每次写前自动备份到 backups/,保留最近 MAX_BACKUPS 份
 */
import fs from "node:fs";
import path from "node:path";
import { LEDGER, BACKUPS, MAX_BACKUPS, FILES, READONLY_FILES } from "./config.mjs";

const p = (file) => path.join(LEDGER, file);

export const mtimeOf = (file) => {
  try { return fs.statSync(p(file)).mtimeMs; } catch { return 0; }
};

export const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(p(file), "utf8")); } catch { return null; }
};

/** 原子写: tmpfile + rename */
export function atomicWrite(file, text) {
  const target = p(file);
  const tmp = path.join(LEDGER, `.${file}.tmp-${process.pid}-${Date.now()}`);
  fs.writeFileSync(tmp, text, "utf8");
  fs.renameSync(tmp, target);
}

/** 写前备份(单文件),prune 到 MAX_BACKUPS */
export function backup(file) {
  try {
    fs.mkdirSync(BACKUPS, { recursive: true });
    const src = p(file);
    if (!fs.existsSync(src)) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    fs.copyFileSync(src, path.join(BACKUPS, `${file.replace(/\.json$/, "")}-${stamp}.json`));
    const all = fs.readdirSync(BACKUPS)
      .filter(f => f.startsWith(file.replace(/\.json$/, "") + "-"))
      .sort();
    while (all.length > MAX_BACKUPS) fs.unlinkSync(path.join(BACKUPS, all.shift()));
  } catch (e) {
    console.error("[backup]", e.message);
  }
}

/** 一次取全部四个文件 + mtime + readonly 标记 */
export function readState() {
  const state = {};
  for (const [k, f] of Object.entries(FILES)) {
    state[k] = { data: readJson(f), mtime: mtimeOf(f), readonly: READONLY_FILES.has(k) };
  }
  return state;
}

/** task_id 起号:扫现有最大编号 +1 */
export function nextTaskId(list) {
  let max = 0;
  for (const t of list) {
    const m = /^RD-(\d+)$/.exec(t.task_id || "");
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `RD-${String(max + 1).padStart(3, "0")}`;
}
