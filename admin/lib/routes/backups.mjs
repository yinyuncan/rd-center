/**
 * lib/routes/backups.mjs — GET /api/backup-list + GET /api/backup/<name>(防路径穿越)
 */
import fs from "node:fs";
import path from "node:path";
import { json, raw } from "../http.mjs";
import { BACKUPS } from "../config.mjs";

export function handle(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api","backup",...]

  // GET /api/backup-list
  if (req.method === "GET" && url.pathname === "/api/backup-list") {
    try {
      const items = fs.readdirSync(BACKUPS).filter(f => f.endsWith(".json")).sort().reverse();
      return json(res, 200, { items });
    } catch { return json(res, 200, { items: [] }); }
  }

  // GET /api/backup/<name>
  if (req.method === "GET" && parts[1] === "backup" && parts[2]) {
    const name = path.basename(parts[2]);
    if (!/^[\w.-]+\.json$/.test(name)) return json(res, 400, { error: "bad name" });
    const p = path.join(BACKUPS, name);
    if (!fs.existsSync(p)) return json(res, 404, { error: "not found" });
    const text = fs.readFileSync(p, "utf8");
    return raw(res, 200, "application/json; charset=utf-8", text);
  }
}
