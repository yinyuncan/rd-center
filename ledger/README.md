# ledger/ — 台账(bot 与后台共享)

4 个 JSON 文件是 bot 团队与后台的"共享数据库",字段规范见根目录 `README.md` 的「台账字段」。

| 文件 | 内容 | 常规写者 |
|---|---|---|
| `backlog.json` | 需求池 | 需求管家(PM 只动 status 三字段) |
| `team-status.json` | 角色忙闲(6 行) | 各角色写自己那行 |
| `devlog.json` | 任务流水 | 流水线各环节 |
| `repos.json` | 授权仓库清单 | 所有者/协调员 |

## 模板播种

`templates/` 下是同名的空模板(首次部署用)。**`scripts/start.sh` 启动时自动播种**:哪个文件不存在就从模板复制一份,已存在的不碰。手动播种:

```bash
for f in backlog team-status devlog repos; do
  [ -f "$f.json" ] || cp "templates/$f.json" "$f.json"
done
```

> 模板目录本身不入库被覆盖 —— `ledger/*.json` 在 .gitignore 里,`ledger/templates/` 与 `ledger/README.md` 入库。
