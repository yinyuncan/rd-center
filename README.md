# rd-center — 自治研发团队工作台账

在 [Orca](https://orca.so) 上运行的 **6 个 bot 组成的自治研发团队**：你在后台提需求，bot 们自己完成 设计 → 开发 → 验收 → 提 PR → 合并归档 的全流水线。所有状态落在一组本地 JSON 台账里（替代 Google Sheet 方案），配一个零依赖的 Node 管理后台做可视化监控与台账 CRUD。

## 截图

![管理台主页面](docs/screenshots/main.png)

*需求池 CRUD + 仓库清单 + 5 秒自动刷新*

![流水线监控](docs/screenshots/pipeline.png)

*6 角色忙闲徽章 + 7 列流水线看板（设计方案 → 开发中 → 验收中 → 修复返工 → 待合并 → 已合并 → 已归档）+ devlog 明细*

| 新增需求（支持 ⌘-V 粘贴截图） | 仓库目录选择器 + git remote 自动识别 |
|---|---|
| ![需求弹窗](docs/screenshots/task-modal.png) | ![目录选择器](docs/screenshots/folder-picker.png) |

## 团队组成

| 角色 | 职责 | 台账写权限 |
|---|---|---|
| 🧭 项目经理 | 巡检认领需求、派发设计师、归档已完成任务 | backlog（status 字段）、team-status、devlog |
| 📝 需求管家 | 验证需求（repo 在清单里、信息齐全）后写入需求池 | backlog |
| 🎨 设计师 | 出方案，交完当场复位自己 | team-status（自己行）、devlog |
| ⚒️ 开发者 | worktree 实现代码 | devlog |
| 🛰 GitHub监视员 | 巡检各仓库新 issue，摘要给需求管家 | 无（只递摘要） |
| 🔬 QA | 验收、提 PR；`merge=auto` 的任务自己 squash 合并 | devlog |

## 快速开始

### 环境要求

- macOS + **Node.js ≥ 18**（ESM stdlib，零 npm 依赖，管理后台开箱即跑）
- [Orca](https://orca.so) 桌面版，bot 已创建（`~/.orca/bots/<bot>/`）
- `gh` CLI 已登录（QA 提 PR / PM 查 PR 状态 / 监视员扫 issue）
- bot 侧读写台账走**绝对路径**，目录搬家需要重渲染 SOUL（见下）

### 1. 部署台账目录

把本仓库放到任意位置（例如 `~/rd-center`），记下绝对路径 —— 后面所有渲染都基于它：

```
rd-center/
├── README.md            本文件
├── ledger/              台账(4 个 json,bot 读写)+ templates/ 空模板
├── souls/               6 份 SOUL 模板(含 {{LEDGER_DIR}} 占位符)
├── scripts/             config.env + render_souls.sh + start.sh
├── data/
│   ├── backups/         后台写前自动备份(保 20 份)
│   ├── uploads/         需求描述贴图
│   └── archive/         历史散落文件
├── docs/                文档 + 截图
└── admin/               管理后台
```

4 个台账 json 是本地运行时数据（.gitignore 排除），**首次部署不用手建**：`scripts/start.sh` 启动时自动从 `ledger/templates/` 播种缺失的文件（已存在的不碰）。也可手动：

```bash
cd ledger && for f in backlog team-status devlog repos; do
  [ -f "$f.json" ] || cp "templates/$f.json" "$f.json"
done
```

### 2. 渲染 SOUL 到 bot

```bash
# 改 scripts/config.env 里的 LEDGER_DIR 为本机绝对路径
bash scripts/render_souls.sh
```

脚本按 bot.json 的显示名匹配 `~/.orca/bots/*/`，把渲染结果写入各 bot 的 `SOUL.md`。**什么时候要跑**：台账目录搬家 / 改了 souls/ 模板 / 新机器部署。增删仓库不用跑（仓库清单在 ledger/repos.json，bot 运行时自己读）。

### 3. 启动管理后台

```bash
bash scripts/start.sh              # 前台启动(Ctrl-C 停止)
bash scripts/start.sh restart      # 后台启动(推荐)
bash scripts/start.sh status       # 看状态(进程 + 健康检查)
bash scripts/start.sh stop         # 停止
RDC_ADMIN_PORT=5000 bash scripts/start.sh   # 换端口
```

浏览器打开 **http://127.0.0.1:4319** —— 仅本机监听、无鉴权，**勿暴露到局域网**。

### 4. 接入流水线

1. 后台「+ 新增仓库」：填 `owner/name` + 本地路径（可用目录选择器，选完自动 `git remote` 识别仓库全名）+ enabled 开关。开发者建 worktree 用 `--repo path:<本地路径>`，不依赖 Orca repo id。
2. 后台「+ 新增需求」：标题 / 仓库 / 需求描述（可 ⌘-V 粘贴截图）/ 优先级 / 验收标准 / **合并方式**（自动 = QA 验收后自己 squash 合并；人工 = 留 PR 等你合并）。
3. 等 PM 巡检认领（automation 每 ≤15 分钟一轮；认领条件：`ready to go` + `to_go=yes` + repo 在清单里）。

## 架构设计

### 整体

```
┌─────────────── Orca ───────────────────────────────────────┐
│  PM巡检 automation (*/15) ──→ 🧭 项目经理 ──handoff──→ 🎨 设计师  │
│  Issue巡检 automation (*/30) → 🛰 监视员 ──issue摘要──→ 📝 需求管家 │
│                                          设计师 ──→ ⚒️ 开发者    │
│                                          开发者 ──→ 🔬 QA ──→ PR  │
│                          (派发全部 --chat new,每任务独立上下文)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ 绝对路径读写
┌──────────────────────────────▼──────────────────────────────┐
│  ledger/  backlog.json  team-status.json  devlog.json  repos.json │
└──────────────────────────────┬──────────────────────────────┘
                               │ 原子写 + 乐观锁
┌──────────────────────────────▼──────────────────────────────┐
│  admin/  Node stdlib HTTP(4319)  ⇄  public/ 原生 ESM 前端     │
│  data/backups/  data/uploads/                                │
└─────────────────────────────────────────────────────────────┘
```

**三方共享一份 JSON**：bot（LLM 驱动）写台账、后台（你）读写、监控页 5 秒轮询。并发安全靠：原子写（tmpfile+rename，bot 不会读到半个 JSON）+ 乐观锁（PUT 带 mtime，bot 刚写过 → 409 提示刷新，不覆盖）。

### 目录结构

```
rd-center/
├── ledger/                     台账(bot 与后台共享)
│   ├── backlog.json              需求池
│   ├── team-status.json          角色忙闲(6 行,每角色写自己那行)
│   ├── devlog.json               任务流水(每任务一条)
│   ├── repos.json                授权仓库清单(总闸)
│   └── templates/                同名空模板(start.sh 自动播种缺失文件)
├── souls/                      SOUL 模板({{LEDGER_DIR}} 占位符)
├── scripts/
│   ├── config.env                LEDGER_DIR 部署变量
│   ├── render_souls.sh           模板渲染 → ~/.orca/bots/<bot>/SOUL.md
│   └── start.sh                  后台启动/停止/重启/状态(+台账播种)
├── data/
│   ├── backups/                  写前自动备份(保 20 份)
│   ├── uploads/                  贴图(bot 只读)
│   └── archive/                  历史文件归档
├── docs/screenshots/           README 截图
└── admin/                      管理后台
```

### admin 后端(模块化)

```
admin/
├── server.mjs            入口:路由分发 + 静态服务(~75 行)
├── lib/
│   ├── config.mjs          路径/端口/常量(单一来源)
│   ├── http.mjs            json/raw/请求体工具
│   ├── store.mjs           原子写 + 乐观锁 + 备份 + readState
│   ├── validate.mjs        backlog/repos 写入校验(纯函数)
│   └── routes/
│       ├── state.mjs       GET  /api/state            一次取 4 文件+
│       ├── backlog.mjs     GET  /api/next-task-id     mtime
│       │                   PUT  /api/backlog          乐观锁+校验+备份
│       ├── repos.mjs       PUT  /api/repos
│       ├── backups.mjs     GET  /api/backup-list
│       │                   GET  /api/backup/<name>    (防路径穿越)
│       ├── uploads.mjs     POST /api/upload            贴图
│       │                   GET  /api/uploads/<name>   回显
│       └── fsbrowse.mjs    GET  /api/list-dirs         目录浏览器
│                           GET  /api/detect-repo       git remote 识别
```

**路由契约**：每模块导出 `handle(req, res, url)`；命中即写响应，入口按 `res.writableEnded` 判断是否继续匹配下一个模块。

### admin 前端(零构建,原生 ESM)

```
admin/public/
├── index.html              骨架:header + <main id="app">
├── css/app.css             全部样式
└── js/
    ├── app.mjs             入口:拼骨架 + window 桥接 + 5s 轮询
    ├── api.mjs             $/esc/toast/fetch
    ├── ui.mjs              statusBadge / formRow 共用小件
    ├── store.mjs           状态 S + load()(setOnLoaded 回调注册)
    ├── modal.mjs           弹窗蒙层 + toast 容器
    ├── section-backlog.mjs   需求池(markup + render)
    ├── section-repos.mjs     仓库清单
    ├── section-pipeline.mjs  流水线监控
    ├── section-json.mjs      原始 JSON
    └── forms.mjs           需求/仓库表单、目录选择器、贴图上传
```

**约定**：每个 section 模块自带 `html` 常量（该区块 markup）+ `render(S)`；渲染 HTML 里的 `onclick="window.xxx(...)"` 由 app.mjs 统一桥接；依赖单向 `app → sections/ui/forms/modal/store`，store 用 `setOnLoaded` 回调注册渲染，避开循环引用。

## 台账字段

### ledger/backlog.json(需求池)

| 字段 | 说明 |
|---|---|
| `task_id` | RD-XXX 起号递增（后台自动） |
| `repo` | GitHub 仓库全名，必填，须在 repos.json 且 enabled |
| `title` / `requirement` | 标题 / 需求描述（可含 `![截图](data/uploads/xxx.png)`） |
| `source` | "所有者(后台)" 或 "github issue #N" |
| `priority` | P0–P3 |
| `to_go` | yes / no（no = 暂停，流水线不推进） |
| `status` | `ready to go` → 认领后 `in progress` → 合并归档后 `done`；另 `blocked` 表暂停 |
| `verification` | 可执行的验收标准（QA 照着跑） |
| `merge` | `auto` = QA 验收通过后自己 squash 合并；缺省/`manual` = 所有者人工合并 |
| `updated_at` / `done_at` | 时间戳 |

> **写者**：需求管家是唯一常规写者。PM 有两处例外写点（只动 status/updated_at/done_at）：认领时 `ready to go → in progress`，归档时 `→ done`。

### ledger/team-status.json(角色忙闲,6 行)

| 字段 | 说明 |
|---|---|
| `role` | 角色名 |
| `availability` | `idle` / `busy` |
| `ongoing_task_id` / `start_at` | 当前任务 / 开始时间 |
| `status` | 阶段枚举：`designing`(出方案) / `coding`(开发) / `verifying`(验收) / `none` |

> 每个角色只写**自己那一行**。设计师交完方案当场复位，PM 归档后复位。开发者/QA 不写 team-status（只在 devlog 流转）。

### ledger/devlog.json(任务流水,每任务一条)

| 字段 | 说明 |
|---|---|
| `task_id` / `repo` / `pr_id` / `worktree` | 任务标识与产出 |
| `status` | In design → in dev → In verification → bug fixing → PR filed → merged |
| `verified` | yes / no |
| `merged_at` | 合并时间 |

### ledger/repos.json(授权仓库清单)

| 字段 | 说明 |
|---|---|
| `repo` | GitHub 仓库全名（唯一键） |
| `local_path` | 本地路径（必填；开发者建 worktree 用） |
| `default_branch` | 默认分支（缺省 main） |
| `orca_repo_id` | 选填（worktree 优先按本地路径，不依赖它） |
| `enabled` | **总闸**：false = 该仓库摘出流水线 |
| `note` | 备注 |

## 状态流转

```
PM 认领:      backlog=in progress          team-status(PM)=busy/designing   devlog=In design (+repo)
设计师出方案:                                team-status(设计师)=busy/designing
设计师派发:   devlog=in dev                 team-status(设计师)当场复位 idle/none ← 交完方案就复位,不等 merged
开发完成:                                   devlog=In verification
QA 通过:      提 PR                         devlog=PR filed (+pr_id, verified=yes)
              merge=auto → QA 自己 squash 合并(PR 很快变 MERGED)
              merge=manual(缺省)→ 留 PR 等所有者人工合并
QA 退回:                                    devlog=bug fixing
PM 见 merged: backlog=done (+done_at)       team-status(PM)复位 idle/none      devlog=merged (+merged_at)
```

- **team-status** 回答"每个角色此刻在忙什么"（人视角）；**devlog** 回答"每个任务走到哪一步"（任务视角）。
- 后台监控交叉校验 4 种不一致：busy 无 ongoing / busy 有 ongoing 但任务已 merged（没复位）/ backlog in progress 但 devlog 漏写 / devlog 在跑但 backlog 标暂停。
- **同一仓库同时只允许一个任务**（PM 认领时查 devlog）；不同仓库可并行。

## 管理后台

浏览器打开 http://127.0.0.1:4319（详见 `admin/README.md`）：

| 区块 | 能力 |
|---|---|
| 需求池 | 新增（task_id 自动起号）/ 编辑 / 删除；按仓库、状态筛选；⌘-V 粘贴截图存 `data/uploads/` 并以 markdown 引用插入；合并方式下拉（默认自动） |
| 仓库清单 | 新增 / 编辑 / 删除 / enabled 开关；**目录选择器** + `git remote` 自动识别仓库全名；校验路径存在与 repo 格式 |
| 流水线监控 | 6 角色忙闲徽章 + 7 列看板 + devlog 明细 + 一致性警告条；只读，5 秒自动刷新 |
| 原始 JSON | 四文件只读查看 + 复制，人工兜底 |

### API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/state` | 四文件 + mtime + readonly 标记 |
| GET | `/api/next-task-id` | task_id 起号 |
| PUT | `/api/backlog` | 乐观锁 409 + 校验 + 备份 + 原子写 |
| PUT | `/api/repos` | 同上 |
| GET | `/api/backup-list` / `/api/backup/<name>` | 备份列表 / 内容 |
| POST | `/api/upload` | 贴图（png/jpg/gif/webp/svg，≤10MB） |
| GET | `/api/uploads/<name>` | 贴图回显 |
| GET | `/api/list-dirs?p=` | 目录浏览器（~ 展开，≤400 项） |
| GET | `/api/detect-repo?p=` | git remote → GitHub 仓库全名 |

### 并发安全（与 bot 共存）

- 写入 = 临时文件 + rename（同卷原子），bot 不会读到半个 JSON；
- 乐观锁：保存时带 mtime，bot 刚写过 → HTTP 409，前端提示刷新（不覆盖 bot 的更新）；
- devlog / team-status 界面**只读**（bot 领地，后台绝不写）；
- 每次写前自动备份到 `data/backups/`，保留最近 20 份。

## Orca 侧配置

- **Automation**（后台/CLI 创建）：
  - PM 巡检 `*/15 * * * *`，`--runs-in new`（每次新会话）；提示词大意："按 SOUL.md 推进流水线；若自己 idle 且无 ready to go 任务，本轮无事直接结束"。
  - Issue 巡检 `*/30 * * * *`，`--runs-in new`。
- **派发**：全部 `orchestration send --chat new`（每任务独立上下文，连续性靠台账 + MEMORY，不靠对话历史）。
- **bot 目录**：`~/.orca/bots/<dir>/SOUL.md` 是渲染目标（目录名 ≠ 显示名，render_souls.sh 按 bot.json 的 name 匹配）。
- **worktree**：开发者建 `orca worktree create --repo path:<本地路径>`（不依赖 Orca repo id）。

## 运维

```bash
bash scripts/start.sh status                    # 服务状态 + 健康检查
tail -f admin/server.log                        # 日志
bash scripts/render_souls.sh                    # 改模板/搬家后重渲染
ls data/backups/                                # 写前备份(保 20)
```

- 日志路径在 `admin/server.log`（start.sh restart 后台模式追加写入）。
- 端口改法：`RDC_ADMIN_PORT=<port> bash scripts/start.sh restart`。
- **开机自启**（可选，恢复 launchd 方式）：把下面 plist 存为 `~/Library/LaunchAgents/com.rdcenter.admin.plist` 后 `launchctl bootstrap gui/$(id -u)` —— 注意 plist 与 start.sh 二选一，别同时跑两个实例。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.rdcenter.admin</string>
  <key>ProgramArguments</key>
  <array>
    <string>/opt/homebrew/bin/node</string>
    <string>/Volumes/kioxia/yuncan/rd-center/admin/server.mjs</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict><key>RDC_ADMIN_PORT</key><string>4319</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/Volumes/kioxia/yuncan/rd-center/admin/server.log</string>
  <key>StandardErrorPath</key><string>/Volumes/kioxia/yuncan/rd-center/admin/server.log</string>
</dict>
</plist>
```

## 踩坑记录

- **台账路径写死在 SOUL 里**：6 个 bot 的 SOUL.md 各引用 `{{LEDGER_DIR}}/ledger/*.json`，目录搬家后必须 `render_souls.sh` 重渲染，否则 bot 读到旧路径。
- **PR 状态要每轮重查**：PM 归档检查第 1 步必须当场跑 `gh pr view`，禁止复用上一轮结论 —— 否则"所有者已合并"这种外部事件永远卡不住，任务停在"待合并"。
- **原子写的 tmpfile 必须同目录**：跨目录 rename 会失败（rename 不跨文件系统时不报错，跨挂载点才报错；tmpfile 放 ledger/ 同目录最稳）。
- **`.mjs` 的 MIME**：静态服务必须给 `.mjs` 返回 `text/javascript`，否则浏览器 strict MIME 检查直接拒绝执行。
- **乐观锁 409 不是 bug**：bot 刚写过台账时前端保存会撞 409，提示刷新后再改 —— 这是防覆盖设计，不要自动重试。
- **uploads 引用是数据不是代码**：backlog 里 markdown 引用 `data/uploads/xxx.png`；后台上传返回的 `file: uploads/<name>` 只是前端标识，GET 回显走 URL `/api/uploads/<name>`，与磁盘位置无关。

## 已知边界

- **仅 macOS + 本机部署**：launchd/plist、`~/.orca/bots/`、`os.homedir()` 都是 macOS 路径假设。
- **无鉴权**：127.0.0.1-only 是唯一的门，勿用 ngrok/局域网暴露。
- **台账是 JSON 不是数据库**：4 个文件 + 乐观锁 + 备份，够用但不抗高并发写（bot 团队规模下没问题）。

## License

MIT
