#!/bin/bash
# start.sh — 启动/停止/重启/查看 rd-center 管理后台(前台模式)
#
# 用法:
#   bash scripts/start.sh            前台启动(Ctrl-C 停止)
#   bash scripts/start.sh stop       后台启动(停止)
#   bash scripts/start.sh restart    重启(后台启动 + 停止)
#   bash scripts/start.sh status     看状态(进程 + 健康检查)
#
# 端口:默认 4319,可用环境变量覆盖(RDC_ADMIN_PORT=5000 bash scripts/start.sh)
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
SERVER="$ROOT/admin/server.mjs"
PORT="${RDC_ADMIN_PORT:-4319}"
LOG="$ROOT/admin/server.log"
PIDFILE="$ROOT/admin/server.pid"
LEDGER="$ROOT/ledger"

NODE="$(command -v node || true)"
[ -n "$NODE" ] || { echo "❌ 找不到 node(需 Node 18+,零依赖但要用 ESM)"; exit 1; }

# 台账播种:缺哪个 json 就从 templates/ 复制(已存在的不碰)
seed_ledger() {
  [ -d "$LEDGER/templates" ] || return 0
  for f in backlog team-status devlog repos; do
    if [ ! -f "$LEDGER/$f.json" ] && [ -f "$LEDGER/templates/$f.json" ]; then
      cp "$LEDGER/templates/$f.json" "$LEDGER/$f.json"
      echo "· 播种 ledger/$f.json"
    fi
  done
}

# 优先看 pidfile;没有 pidfile 时按"监听 127.0.0.1:$PORT 的进程"找(兼容 launchd 起的)
running_pid() {
  if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
    cat "$PIDFILE"; return 0
  fi
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null | head -1 || true
}

case "${1:-start}" in
  start)
    seed_ledger
    pid=$(running_pid)
    if [ -n "$pid" ]; then
      echo "已在运行(PID $pid)— 如需重启:bash scripts/start.sh restart"
      exit 0
    fi
    echo "▶ 前台启动 http://127.0.0.1:$PORT (Ctrl-C 停止)"
    exec "$NODE" "$SERVER"
    ;;
  stop)
    pid=$(running_pid)
    if [ -n "$pid" ]; then
      kill "$pid"
      rm -f "$PIDFILE"
      echo "■ 已停止(原 PID $pid)"
    else
      echo "未在运行"
    fi
    ;;
  restart)
    seed_ledger
    pid=$(running_pid)
    if [ -n "$pid" ]; then
      kill "$pid" 2>/dev/null || true
      sleep 0.5
    fi
    echo "▶ 后台启动…"
    nohup "$NODE" "$SERVER" >> "$LOG" 2>&1 &
    echo $! > "$PIDFILE"
    sleep 0.6
    if kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
      echo "✓ 运行中(PID $(cat "$PIDFILE")) http://127.0.0.1:$PORT"
    else
      echo "❌ 启动失败,看日志: $LOG"; rm -f "$PIDFILE"; exit 1
    fi
    ;;
  status)
    pid=$(running_pid)
    if [ -n "$pid" ]; then
      echo "● 运行中(PID $pid)"
    else
      echo "○ 未运行"
    fi
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/state" || true)
    [ "$code" = "200" ] && echo "✓ 健康检查 OK (http://127.0.0.1:$PORT/api/state)" \
      || echo "✗ 健康检查失败 (HTTP ${code:-000})"
    ;;
  *)
    echo "用法: bash scripts/start.sh [start|stop|restart|status]"
    ;;
esac