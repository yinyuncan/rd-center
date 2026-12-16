/**
 * js/store.mjs — 全局状态:持有 S + 拉取,加载完回调通知(注册制,避免循环引用)
 */
import { api } from "./api.mjs";

let S = null;   // {backlog:{data,mtime}, repos:…, devlog:…, 'team-status':…}
let onLoaded = null;

/** 只读状态快照(各模块经此拿数据,不直接 import 可变绑定) */
export const getState = () => S;

/** 注册加载后回调(app.mjs 注册渲染 + 刷新时间) */
export const setOnLoaded = (fn) => { onLoaded = fn; };

export async function load() {
  S = await api("/api/state");
  if (onLoaded) onLoaded(S);
  return S;
}