/**
 * lib/http.mjs — HTTP 响应/请求体工具
 */
import { MAX_BODY } from "./config.mjs";

/** 发 JSON 响应 */
export const json = (res, code, obj) => {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
};

/** 发原始响应(字节 + content-type) */
export const raw = (res, code, ctype, buf) => {
  res.writeHead(code, { "Content-Type": ctype, "Cache-Control": "no-store" });
  res.end(buf);
};

/** 读 JSON 请求体(带上限保护;超限/坏 JSON 返回 null) */
export function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = "";
    let over = false;
    req.on("data", (c) => {
      body += c;
      if (body.length > MAX_BODY) { over = true; req.destroy(); }
    });
    req.on("end", () => {
      if (over) return resolve(null);
      try { resolve(JSON.parse(body)); } catch { resolve(null); }
    });
    req.on("error", () => resolve(null));
  });
}

/** 读原始请求体(带大小上限,超限 destroy) */
export function readRawBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", (e) => reject(e));
  });
}
