# Git 版本管理、分支 Fork 与多版本并行指南

> 本文面向不熟悉 Git 的使用者，说明 StageLab 当前已经配置好的版本管理方式：如何保存和回退版本、如何维护特殊场景的长期分支、如何手动发布 Git 标签、如何生成版本拓扑 SVG，以及如何在本机同时运行新旧版本而不污染工程数据。
>
> 对应配置状态：2026-12-28。当前 `main` 与 `origin/main` 同步，远端为 `https://github.com/OpticalChopping/Ren-Chan-Now.git`；当前 `package.json` 版本为 `1.0.1`，已创建并推送 annotated tag `v1.0.1` 作为第一个可回退基线。

## 1. 已经配置好的部分

| 项目 | 当前状态 |
|---|---|
| Git 仓库 | 已初始化；`main` 跟踪 `origin/main` |
| 版本标签 | 手动维护；当前基线 `v1.0.1`，没有自动发布脚本 |
| 分支模型 | `main` + 短期 `feature/<主题>` + 长期 `fork/<场景>` |
| 版本拓扑图 | `npm run graph:versions` 手动生成两张 SVG 到 `docs/version-graphs/` |
| 新旧版本并存 | 本机使用不同端口（不同 origin）；`npm run preview:version -- <标签或分支> --port 4174` |
| 工程数据 | 不在 Git 中；回退前按第 8 节导出工程 JSON 备份，必要时导入恢复 |
| 忽略目录 | `.versions/`（旧版本预览 worktree）与 `backups/`（工程 JSON 备份）已加入 `.gitignore` |

这套配置有意**不做**自动发版：不会自动改版本号、自动打标签或自动推送 tag。你可以手动决定何时把一个提交标记为版本，随后再运行拓扑图命令。

## 2. 三条最重要的规则

1. **`main` 保持可运行**：功能改动先放到 `feature/...` 或 `fork/...` 分支，确认测试通过后再合并到 `main`。
2. **版本用标签标记**：回退和追溯都以 tag 为准（如 `v1.0.1`）。标签是手动创建的；已经推送的版本标签不要移动、删除或重建。
3. **Git 不管浏览器数据**：工程数据保存在浏览器 IndexedDB 与 localStorage 中，不在仓库里。回退程序前先导出工程 JSON；新旧版本必须运行在不同端口或不同域名下，才会真正隔离数据。

## 3. 日常提交：从修改到推送

首次使用的建议顺序：

```powershell
# 查看当前状态（红色/绿色文件表示有未提交或未推送的改动）
git status

# 拉取远端最新提交；只接受可以快进的历史
git fetch origin --prune
git switch main
git pull --ff-only origin main

# 修改文件后查看差异
git diff

# 运行本项目的检查
npm run typecheck
npm test
npm run build
npm run docs:check

# 只添加你确认要提交的文件
git add path/to/file1 path/to/file2
git commit -m "fix: 说明这次修改"
git push origin main
```

提交信息建议保持简单英文前缀：`feat:`（新功能）、`fix:`（修复）、`docs:`（文档）、`chore:`（杂项/工具）。提交前不要用 `git add -A` 扫入 `.versions/`、`backups/`、`dist/`、`logs/` 或素材以外的临时文件——这些应保持被忽略。

## 4. 分支模型与 Fork 长期分支

### 4.1 分支命名约定

| 分支 | 用途 | 生命周期 |
|---|---|---|
| `main` | 当前可运行、可交付的主线 | 长期 |
| `feature/<主题>` | 一次普通功能或修复 | 短期，合并后删除 |
| `fork/<场景>` | 针对特殊场景的长期独立演进分支（本仓库内） | 长期，按需与 main 同步 |

例如：`feature/dialogue-scale`、`fork/dlc-night`、`fork/contest-build`。同一个分支命名应使用短横线或下划线，不用空格。

### 4.2 普通功能分支

```powershell
git switch main
git pull --ff-only origin main
git switch -c feature/my-change

# 开发、测试、提交
git add src tests docs
git commit -m "feat: ..."
git push -u origin feature/my-change
```

在 GitHub 网页上发起 Pull Request，检查后再合并回 `main`。如果只在本地合并，可使用下面的命令（会保留真实合并关系，便于拓扑图展示）：

```powershell
git switch main
git pull --ff-only origin main
git merge --no-ff feature/my-change
git push origin main
git branch -d feature/my-change
```

### 4.3 长期 `fork/<场景>` 分支

本项目选择的是**同一个仓库里的长期分支**，不是 GitHub「Fork」按钮创建的独立仓库。这样仍然可以共享远端、权限、Issue 和文档，但每个 fork 有独立分支与独立版本标签。

从某个稳定版本创建 fork：

```powershell
git switch main
git pull --ff-only origin main
git switch -c fork/dlc v1.0.1
git push -u origin fork/dlc
```

首次创建前，先看有哪些基线版本：

```powershell
git tag --list
```

在 fork 上开发时与功能分支一样提交、推送。fork 版本使用独立标签，避免和主线版本混淆：

```powershell
git switch fork/dlc
git tag -a fork/dlc/v1.0.0 -m "fork/dlc: 第一个特殊场景版本"
git push origin fork/dlc/v1.0.0
```

`fork/dlc/v1.0.0` 是 fork 分支自己的版本号；主线仍使用 `v1.0.1`、`v1.1.0` 这样的标签。版本号只表示标签名称，不会影响代码；关键是要在发布说明里写清楚两个标签的关系。

把主线的更新带入长期 fork（推荐使用 merge，不重写已经推送的 fork 历史）：

```powershell
git fetch origin --prune
git switch fork/dlc
git merge v1.1.0
# 解决冲突，运行测试，再提交并推送
git push origin fork/dlc
```

如果某个修复是通用修复，可以：

```powershell
# 把 fork 上某个提交复制到主线修复分支（或通过 PR）
git switch -c fix/from-fork main
git cherry-pick <提交哈希>
```

把整个 fork 合并回主线：

```powershell
git switch main
git merge --no-ff fork/dlc
```

> GitHub 的「Fork」按钮会创建独立仓库，需要独立 Issue / PR / 权限 / Pages；本次没有配置真正的 GitHub Fork。如果以后需要，请在 GitHub 网页上 Fork，使用相同分支与标签约定；独立 fork 的 `origin` 与 `upstream` 指向需要单独配置。

## 5. 手动标记版本

版本号使用语义化三段式：`vMAJOR.MINOR.PATCH`。

- **PATCH**：只修 bug、文档修正或小幅兼容调整（例如 `v1.0.2`）；
- **MINOR**：新增功能但保持兼容（例如 `v1.1.0`）；
- **MAJOR**：有明确的不兼容变更（例如数据 schema 或生成脚本约定改变，`v2.0.0`）。

当前 `package.json` 的 `version` 是 `1.0.1`，基线标签为 `v1.0.1`。以后发布要**手动**同时更新 `package.json` 的 `version` 和 `CHANGELOG.md`，再打标签；本项目没有自动修改版本号的脚本。

### 5.1 一次手动版本发布的推荐步骤

假设要发布 `v1.1.0`：

```powershell
git switch main
git fetch origin --prune
git pull --ff-only origin main

# 1. 手动修改 package.json 的 version 为 1.1.0，并在 CHANGELOG.md 写入本次变更
# 2. 运行检查
npm run typecheck
npm test
npm run build
npm run docs:check

# 3. 提交版本变更
git add package.json CHANGELOG.md
git commit -m "chore(release): v1.1.0"

# 4. 手动创建 annotated tag
git tag -a v1.1.0 -m "v1.1.0"

# 5. 生成并提交版本拓扑图（见第 8 节）
npm run graph:versions
git add docs/version-graphs
git commit -m "docs: update version topology for v1.1.0"

# 6. 推送主线与 tag
git push origin main
git push origin v1.1.0
```

如果同时只推已经提交的标签，也可以在主线推送后运行：

```powershell
git push origin v1.1.0
```

不要把 `npm version` / 自动 release 脚本作为本流程的替代；一旦 tag 已经推送到远端，请不要移动或删除它（确需撤销时应在 GitHub 上明确记录并通知协作者）。

## 6. 回退到已有版本

Git 回退的是**代码与脚本**；浏览器工程数据不会变。回退前请按第 9 节备份。

### 6.1 最安全：在独立工作区/端口运行旧版本

```powershell
npm run preview:version -- v1.0.1 --port 4174
```

这个命令：

- 在 `.versions/v1.0.1` 创建独立的 Git worktree（分离 HEAD），不会改动当前 `main` 或你的工作区；
- 首次运行时在该目录执行 `npm ci` 与 `npm run build`；之后复用；
- 在该工作区启动一个本地服务，默认地址 `http://127.0.0.1:4174/`；
- 不改代码、不创建标签、不提交、不推送。

要同时看当前版本，在另一个终端从仓库根目录运行：

```powershell
npm run build
npm run preview -- --port 4173
```

浏览器分别打开 `http://127.0.0.1:4173/`（当前离线开发版本）和 `http://127.0.0.1:4174/`（`v1.0.1`）。

如果已经有一个相同标签的预览工作区，命令会复用；标签不会变化。若想强制重新构建，加 `--rebuild`。如果某个分支（不是标签）已经移动到新提交，助手会拒绝自动重置并提示你先确认 / 移除旧预览工作区。

清理预览工作区：

```powershell
git worktree list
git worktree remove --force .versions/v1.0.1
```

### 6.2 临时把当前工作区切到旧版本（不推荐长期这样用）

如果你只想在当前目录查看旧代码、而不需要新旧版本同时运行：

```powershell
git status                 # 先确认没有未提交改动
git switch --detach v1.0.1
# 查看、构建或运行旧版本
git switch main            # 回到主线
```

这会进入「分离 HEAD」状态：可以查看与运行，但不要在这个状态下开发并忘记保存分支。要基于旧版本继续开发，使用 `git switch -c fix/from-v1.0.1 v1.0.1`。

### 6.3 撤销某个已经进入主线的提交

如果 `main` 已经推送，优先使用 `git revert`，它不会改写别人已有的历史：

```powershell
git switch -c fix/revert-bad-change main
git revert <提交哈希>
# 测试后提交 PR / 合并回 main
```

只有本地未推送的提交才考虑 `git reset --soft HEAD~1`；不要对已经共享的 `main` 执行 `git reset --hard` 或 `git push --force`。

## 7. 新旧版本同机运行与数据隔离

当前工程数据保存在浏览器：

- IndexedDB 数据库：`renpy-stagelab`，对象仓库：`projects`；
- localStorage：`stagelab.theme`（主题）。

浏览器按 **origin**（协议 + 主机 + 端口）隔离这些存储。`http://127.0.0.1:4173/` 与 `http://127.0.0.1:4174/` 是两个不同 origin，所以新旧版本默认互不干扰；仅仅换目录但不换端口则仍然共享数据。

推荐端口约定：

| 角色 | 启动方式 | 示例地址 |
|---|---|---|
| 当前开发版本 | 仓库根目录：`npm run preview -- --port 4173` | `http://127.0.0.1:4173/` |
| 旧基线 `v1.0.1` | `npm run preview:version -- v1.0.1 --port 4174` | `http://127.0.0.1:4174/` |
| 某个 fork | `npm run preview:version -- fork/dlc/v1.0.0 --port 4175` | `http://127.0.0.1:4175/` |

第一次打开一个新端口时会看到自己的初始工程（通常是演示工程或空白），这是预期的；需要把某个工程带到另一个版本时，请按第 9 节显式导出 / 导入 JSON，而不是期待自动同步。两边的「打开的其他页面 / 窗口」也可以同时存在。

预览工作区使用 `.versions/<安全名称>`，已在 `.gitignore` 中；`dist/`、`node_modules/` 也不提交。它是本地缓存，可随时删除。

**未来部署到生产环境时**：GitHub Pages 当前只会部署 `main` 的单一站点，不会自动保留旧版本。若要让旧版本和新版本在线上同时运行并隔离数据，需要独立子域名 / 独立站点（不同 origin）或改造浏览器存储命名空间；当前只配置了本地开发流程，未改 Pages 部署。

## 8. 生成版本拓扑 SVG

```powershell
npm run graph:versions
```

命令只读取本地 Git 历史，生成：

- `docs/version-graphs/version-topology.svg`：**版本 / 分支主图**。节点只保留本地分支尖端、版本标签和分离 HEAD，连线连接最近的版本祖先（向下指向更旧版本）。适合一眼查看 `main`、`fork/*` 与各版本标签的关系。
- `docs/version-graphs/commit-topology.svg`：**完整提交图**。每个提交一个节点，连线到父提交；适合追溯每次提交。

![版本 / 分支拓扑](version-graphs/version-topology.svg)

![完整提交拓扑](version-graphs/commit-topology.svg)

使用和限制：

- **只画本地分支与标签**；`origin/*` 远程跟踪分支不参与。需要把远端分支画进来时，先 `git fetch`，并创建 / 切换到本地分支。
- 图在生成时反映当时的历史；生成命令本身产生的后续提交要等下一次运行才会出现。每次手动打版本标签或调整长期 fork 后，请重新运行命令并提交 `docs/version-graphs/`。
- SVG 是矢量图，可在浏览器放大查看；它们是 Git 管理文档，不是软件运行截图，不占用 `screenshots/` 的编号。
- 每次发布不要把拓扑图和代码版本混在同一个 tag 上反复移动：推荐像第 5.1 节那样先生成代码 tag，再单独提交拓扑图。
- 节点颜色仅用于区分 Git 轨道；标签文字颜色：蓝色是分支、棕黄色是版本标签、绿色是 HEAD 标记。含版本标签的节点有外圈。

## 9. 工程数据备份与恢复

Git **不会**保存 IndexedDB 中的工程，也不会因为切换 tag 而恢复你之前的工程数据。推荐在任何版本升级、回退、跨端口预览或清理浏览器数据前执行：

### 9.1 备份

1. 在 StageLab 顶部打开 **工程菜单**。
2. 点击 **「导出工程 JSON」**。
3. 推荐重命名并按约定存放，例如：

   ```text
   backups/雨停之后-v1.0.1-2026-12-28-2212.stagelab.json
   ```

   如果仓库根目录还没有 `backups/`，先新建该目录。`backups/` 已加入 `.gitignore`，不会误提交到仓库；但导出文件可能包含上传素材的 data URL，体积较大且可能包含私人内容，请妥善保管。
4. 需要时再导出一次；不要用 Git 代替工程数据备份。

### 9.2 恢复

1. 打开你希望使用的 StageLab 版本（当前端口或旧版本端口均可，只要它能读取该 JSON 的 `schemaVersion`）。
2. 打开 **工程菜单 →「导入工程 JSON…」**，选择备份文件。
3. 确认导入。导入会替换当前浏览器中的工程并触发自动保存；如有当前未备份的内容，先导出备份。
4. 检查舞台、素材、导出文件是否完整。

注意：

- 当前工程的 `schemaVersion` 为 `1`。如果未来升级到新的 schema，旧程序可能无法读取新 JSON；备份并不保证跨大版本兼容，回退时应使用当时兼容的版本与备份。
- 浏览器数据、主题、不同端口之间的工程都相互独立；不要把「在 4174 导入」误解为改变了 4173 的数据。
- 需要长期保存多个工程时，仍应分别导出 JSON；当前站点只自动保存一个当前工程。

## 10. 常用命令速查

| 想做什么 | 命令 |
|---|---|
| 查看当前分支与改动 | `git status` / `git diff` |
| 查看历史、分支与标签 | `git log --oneline --decorate --graph --all` |
| 查看标签 | `git tag --list`；查看某个标签说明：`git tag -n1 v1.0.1` |
| 新建功能分支 | `git switch -c feature/<主题> main` |
| 新建长期 fork | `git switch -c fork/<场景> v1.0.1` |
| 手动标记版本 | `git tag -a v1.1.0 -m "v1.1.0"` |
| 推送主线与标签 | `git push origin main`；`git push origin v1.1.0` |
| 临时查看旧版本 | `git switch --detach v1.0.1`；返回 `git switch main` |
| 安全撤销一个已推送提交 | `git switch -c fix/revert main`；`git revert <提交>` |
| 同时运行当前与旧版本 | `npm run preview -- --port 4173`；`npm run preview:version -- v1.0.1 --port 4174` |
| 生成 / 更新拓扑 SVG | `npm run graph:versions` |
| 清理旧版本预览工作区 | `git worktree list`；`git worktree remove --force .versions/v1.0.1` |

## 11. 验证与边界

本轮已验证：

- `v1.0.1` annotated tag 已建立；
- 生成脚本在本仓库及含 `fork/*` / merge 提交的临时 Git 仓库中都能生成版本主图与完整提交图；
- `npm run preview:version -- v1.0.1 --port 4174` 能在独立 worktree 中安装、构建并启动旧版本，当前工作区不受影响；
- 不同端口的本地服务同时可访问。

未自动化或需要在 GitHub 网页上完成：

- GitHub「Fork」按钮创建独立仓库、分支保护 / Rulesets、Pull Request 必填审查和强制状态检查，这些属于 GitHub 平台设置，不是本地 Git 配置；
- 生产环境多版本部署与线上数据隔离尚未配置（你目前只在本地开发）；
- 工程数据的备份 / 恢复仍需按第 9 节手动导出 / 导入；Git 不接触浏览器 IndexedDB。

相关文档：[README.md](../README.md) · [docs/README.md](README.md) · [user-guide.md](user-guide.md) · [export-and-renpy-guide.md](export-and-renpy-guide.md) · [testing-and-acceptance.md](testing-and-acceptance.md)
