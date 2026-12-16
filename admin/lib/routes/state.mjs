/**
 * lib/routes/state.mjs — GET /api/state(一次取全部四个文件 + mtime)
 */
import { json } from "../http.mjs";
import { readState } from "../store.mjs";

export function handle(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/state") {
    return json(res, 200, readState());
  }
}
