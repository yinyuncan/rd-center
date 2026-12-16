/**
 * lib/config.mjs — 全局配置(路径/端口/常量),单一来源
 */
import path from "node:path";
import os from "node:os";

export const HOME = os.homedir();
export const DATA = path.join(HOME, "rd-center");
export const LEDGER = path.join(DATA, "ledger");     // 台账 4 个 json
export const BACKUPS = path.join(DATA, "data", "backups");
export const UPLOADS = path.join(DATA, "data", "uploads");
export const PUBLIC = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public");

export const PORT = Number(process.env.RDC_ADMIN_PORT || 4319);
export const HOST = "127.0.0.1";
export const MAX_BACKUPS = 20;
export const MAX_UPLOAD = 10 * 1024 * 1024; // 10MB
export const MAX_BODY = 2e6; // 2MB(JSON PUT 上限)

/** 台账文件:key → 文件名 */
export const FILES = {
  backlog: "backlog.json",
  repos: "repos.json",
  "team-status": "team-status.json",
  devlog: "devlog.json",
};
/** 界面只读(bot 领地) */
export const READONLY_FILES = new Set(["team-status", "devlog"]);

/** 图片 content-type → 扩展名 */
export const IMAGE_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
};
/** 扩展名 → content-type(回显用) */
export const MIME = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
};
