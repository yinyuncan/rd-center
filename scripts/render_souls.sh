#!/bin/bash
# render_souls.sh — 把 souls/ 里的模板(含 {{LEDGER_DIR}} 占位符)按 config.env 渲染,
# 并写入 ~/.orca/bots/<bot目录>/SOUL.md。
#
# 什么时候跑:
#   - 台账目录(LEDGER_DIR)搬家
#   - 修改了 souls/ 下的模板内容
#   - 新机器部署重建 bot
# 什么时候不用跑:
#   - 增删/启用仓库 — 那是 repos.json 的事,bot 运行时自己读,SOUL 里没有仓库清单
#
# 用法:bash ~/rd-center/scripts/render_souls.sh
set -euo pipefail

# 脚本在 scripts/ 下,config.env 同目录,souls/ 在上一级
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
source "$HERE/config.env"

declare -a NAMES=("项目经理" "需求管家" "GitHub监视员" "设计师" "开发者" "QA")

for name in "${NAMES[@]}"; do
  tpl="$ROOT/souls/$name.md"
  [ -f "$tpl" ] || { echo "SKIP: $name (无模板)"; continue; }
  rendered=$(sed -e "s|{{LEDGER_DIR}}|$LEDGER_DIR|g" "$tpl")
  # 找到该名字的 bot 目录
  target=$(for d in ~/.orca/bots/*/; do
    n=$(/usr/bin/python3 -c "import json; print(json.load(open('$d/bot.json'))['name'])" 2>/dev/null || true)
    [ "$n" = "$name" ] && echo "$d" && break
  done)
  if [ -n "$target" ]; then
    printf '%s' "$rendered" > "$target/SOUL.md"
    echo "OK: $name -> $target/SOUL.md"
  else
    echo "SKIP: $name (bot 未创建,渲染结果未写入)"
  fi
done
