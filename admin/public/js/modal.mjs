/**
 * js/modal.mjs — 弹窗蒙层 + toast 容器(挂载/显隐/点蒙层关闭)
 */
import { $ } from "./api.mjs";

export const html = `
<div class="modal-mask" id="mask"><div class="modal" id="modal"></div></div>
<div class="toast" id="toast"></div>`;

export const showModal = (inner) => { $("modal").innerHTML = inner; $("mask").classList.add("open"); };
export const closeModal = () => $("mask").classList.remove("open");

export function init() {
  $("mask").addEventListener("click", (e) => { if (e.target === $("mask")) closeModal(); });
}