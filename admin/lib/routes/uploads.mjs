/**
 * lib/routes/uploads.mjs — POST /api/upload(贴图) + GET /api/uploads/<name>(回显)
 */
import fs from "node:fs";
import path from "node:path";
import { json, raw, readRawBody } from "../http.mjs";
import { UPLOADS, IMAGE_EXT, MIME, MAX_UPLOAD } from "../config.mjs";

export async function handle(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);

  // POST /api/upload — 原始字节,存 uploads/,文件名随机
  if (req.method === "POST" && url.pathname === "/api/upload") {
    const ctype = String(req.headers["content-type"] || "");
    const ext = IMAGE_EXT[ctype.split(";")[0].trim()];
    if (!ext) return json(res, 415, { error: "只支持 png/jpg/gif/webp/svg 图片" });
    let buf;
    try { buf = await readRawBody(req, MAX_UPLOAD); }
    catch (e) { return json(res, 413, { error: "图片超过 10MB" }); }
    const name = new Date().toISOString().slice(0, 10).replace(/-/g, "") +
      "-" + Math.random().toString(36).slice(2, 8) + ext;
    try {
      fs.mkdirSync(UPLOADS, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS, name), buf);
    } catch (e) { return json(res, 500, { error: e.message }); }
    return json(res, 200, { ok: true, file: `uploads/${name}` });
  }

  // GET /api/uploads/<name> — 回显(防路径穿越)
  if (req.method === "GET" && parts[1] === "uploads" && parts[2]) {
    const name = path.basename(parts[2]);
    if (!/^[\w.-]+$/.test(name)) return json(res, 400, { error: "bad name" });
    const p = path.join(UPLOADS, name);
    if (!fs.existsSync(p)) return json(res, 404, { error: "not found" });
    const ext = path.extname(name).toLowerCase();
    const mime = MIME[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime, "Cache-Control": "public, max-age=86400" });
    return res.end(fs.readFileSync(p));
  }
}
