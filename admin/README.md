# admin/ — 研发团队台账管理后台

浏览器可视化管理 `~/rd-center/` 的需求池 / 仓库清单,并实时监控 bot 流水线。
零依赖(Node stdlib),与 bot 共享同一份 JSON 文件,并发安全。

**访问**: http://127.0.0.1:4319 (仅本机,无鉴权,勿暴露到局域网)

## 功能

| 区块 | 能力 |
|---|---|
| 需求池 backlog | 新增(task_id 自动起号)/编辑/删除;按仓库、状态筛选;保存即生效,PM 巡检 ≤15 分钟自动认领;**需求描述支持直接 ⌘-V 粘贴截图**(存 `~/rd-center/data/uploads/`,以 markdown 图片引用插入描述,bot 可读) |
| 仓库清单 repos | 新增/编辑/删除/enabled 开关(接入与摘除流水线的总闸);**本地路径可选「选择本地路径…」目录浏览器**,选完自动 `git remote` 检测并填写仓库全名;orca repo id 选填(开发者建 worktree 用 `--repo path:<本地路径>`,不依赖 id);校验路径存在与 repo 格式 |
| 流水线监控 | 6 角色忙闲徽章 + devlog 状态流,只读,5 秒自动刷新 |
| 原始 JSON | 四文件只读查看 + 复制,人工兜底 |

## 并发安全(与 bot 共存)

- 写入 = 临时文件 + rename(同卷原子),bot 不会读到半个 JSON;
- 乐观锁:保存时带 mtime,bot 刚写过 → HTTP 409,前端提示刷新(不覆盖 bot 的更新);
- devlog / team-status 界面**只读**(bot 领地,后台绝不写);
- 每次写前自动备份到 `~/rd-center/data/backups/`,保留最近 20 份。

## 运维

```bash
launchctl list | grep rdcenter        # 看状态(第二列是上次退出码)
launchctl kickstart -k gui/$(id -u)/com.rdcenter.admin   # 重启服务
launchctl bootout gui/$(id -u)/com.rdcenter.admin  # 停止(取消自启)
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.rdcenter.admin.plist  # 恢复
tail -f ~/rd-center/admin/server.log   # 日志
```

- 崩溃 / kill 后 launchd 自动拉起(KeepAlive),开机自启(RunAtLoad)。
- 端口改法:改 plist 里 `RDC_ADMIN_PORT`,然后 `launchctl kickstart -k` 重启。

## 结构(模块化)

```
server.mjs            入口:创建 server + 路由分发(~70 行)
lib/
  config.mjs          路径/端口/常量(单一来源;LEDGER=台账目录,BACKUPS/UPLOADS=data/ 下)
  http.mjs            json/raw/readJsonBody/readRawBody
  store.mjs           台账存储层:原子写 + 乐观锁 + 备份 + readState + 起号
  validate.mjs        backlog/repos 写入校验(纯函数)
  routes/
    state.mjs         GET /api/state
    backlog.mjs       GET /api/next-task-id + PUT /api/backlog
    repos.mjs         PUT /api/repos
    backups.mjs       GET /api/backup-list + GET /api/backup/<name>
    uploads.mjs       POST /api/upload + GET /api/uploads/<name>
    fsbrowse.mjs      GET /api/list-dirs + GET /api/detect-repo
public/
  index.html          页面骨架(只含 header + <main id="app">,引 css/js)
  css/app.css         全部样式
  js/
    api.mjs           $/esc/toast/fetch 基础工具
    ui.mjs            共用渲染小件:statusBadge / formRow
    store.mjs         全局状态 S + load()(getState() 快照;setOnLoaded 回调注册)
    modal.mjs         弹窗蒙层 + toast 容器(挂载/显隐/点蒙层关闭)
    section-backlog.mjs   需求池 section:顶栏运行状态 + 筛选 + 表格(自带 markup + render)
    section-repos.mjs     仓库清单 section
    section-pipeline.mjs  流水线监控 section:角色卡 + 7 列看板 + devlog 明细
    section-json.mjs      原始 JSON section(标签页 + 视图 + 复制)
    forms.mjs         需求/仓库表单、目录选择器、贴图上传(挂 window 桥接)
    app.mjs           入口:拼装骨架 + window 桥接 + 初始化 + 5 秒轮询
server.log            launchd 日志
index.html.monolith.bak   模块化前的单文件版本(备份)
```

**约定**:
- 后端:路由模块导出 `handle(req, res, url)`;命中即写响应,入口按 `res.writableEnded` 判断是否继续匹配。
- 前端:零构建,浏览器原生 ESM;每个 section 模块自带 `html` 常量(该 section 的 markup)+ `render(S)`;app.mjs 拼进 `<main id="app">`。渲染 HTML 里的 `onclick="window.xxx(...)"` 由 app.mjs 统一桥接到 forms/modal/section 模块。
- 依赖方向单向:app → sections/ui/forms/modal/store;store 被注册 `setOnLoaded` 回调,不反向 import 渲染。

launchd plist:`~/Library/LaunchAgents/com.rdcenter.admin.plist`(ProgramArguments 与日志路径均指向本目录)。
