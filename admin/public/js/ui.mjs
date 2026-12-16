/**
 * js/ui.mjs — 共用渲染小件:状态徽章 / 表单行
 */
import { esc } from "./api.mjs";

export function statusBadge(s) {
  const map = {"ready to go":"b-ready","in progress":"b-dev","blocked":"b-blocked","done":"b-done","merged":"b-merged",
    "PR filed":"b-pr","In design":"b-dev","in dev":"b-dev","In verification":"b-dev","bug fixing":"b-blocked"};
  return `<span class="badge ${map[s]||"b-idle"}">${esc(s)}</span>`;
}

export function formRow(label, inner) { return `<label>${label}</label>${inner}`; }