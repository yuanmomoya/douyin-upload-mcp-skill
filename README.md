## 通过 MCP 操作抖音创作者平台，支持视频、图文与定时发布。

<p align="center">
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/">
    <img src="markdown/douyin.png" alt="Logo" width="150" height="150" style="margin: 0; border-radius: 24px;">
  </a>
</p>

<h1 align="center">Douyin Upload MCP Skill</h1>

<p align="center">
  <a href="#快速开始">快速开始</a>
  ·
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/issues">报告 Bug</a>
  ·
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/issues">提出新特性</a>
</p>

<p align="center">
  <a href="./README.en.md">English</a> | 中文
</p>

<br>

<p align="center">
  <img src="./markdown/example.png" alt="抖音自动发布示例" width="100%">
</p>

<p align="center"><em>▲ 通过 MCP 工具发布视频和图文</em></p>

<br>

# douyin-upload-mcp-skill

通过 MCP 工具操作抖音创作者平台：上传素材、填写标题与描述、设置定时发布，并检查提交结果。浏览器连接与生命周期由本项目的 Daemon 管理。

本仓库 fork 自 [WJZ-P/douyin-upload-mcp-skill](https://github.com/WJZ-P/douyin-upload-mcp-skill)，保留原项目的 [AGPL-3.0 许可证](LICENSE)。在原有视频、图文发布能力上，整理了实际批次上传中使用的定时核验、编辑兼容修复和可复用工作流。

## 本分支的改进

- **定时发布**：视频和图文均支持 `scheduleAt`；提交前检查时间、定时模式和上传状态。
- **平台记录核验**：定时提交后核对唯一标题、准确时间和审核中/待发布状态；兼容新旧作品卡片及带前导零的日期。
- **Mac 输入兼容**：标题和时间使用原生输入框全选；正文在 macOS 使用 Meta+A，其他本机平台使用 Control+A。
- **正文回读**：逐段输入描述，纯话题行逐项确认；清空失败或实际内容不一致时停止发布流程。
- **任务标签页**：通过 `DOUYIN_WORKSPACE_TAB` 区分任务，减少人工切换页面对批处理的干扰。
- **批量操作指南**：提供文案、排期、判重、恢复和复核规则，见 [视频批量定时发布操作指南](docs/UPLOAD_WORKFLOW.md)。

## 能力与边界

| 场景 | 当前支持方式 |
|---|---|
| 视频发布 | 单文件上传、推荐封面、标题与描述、立即或定时提交 |
| 图文发布 | 按传入顺序上传多张图片，支持立即或定时提交；定时路径不自动添加音乐 |
| 登录 | 检测登录阶段并推进流程；扫码和提供短信验证码需要用户参与 |
| 仅准备编辑页 | JS API 的视频 `draftOnly` / 图文 `prepareOnly`，尚未提交发布 |
| 批量上传 | 调用方串行编排单条接口，维护清单、排期、判重与执行记录 |
| 平台待发布核验 | `verifyScheduled()` 检查当前已加载的作品记录；分页和滚动加载由调用方处理 |

定时成功表示平台已接收任务，作品仍可能处于审核中。实际审核、到点公开和投稿额度由平台决定。仅准备编辑页不代表保存了独立云端草稿。

## 快速开始

### 1. 获取项目并安装依赖

准备 Node.js、npm 和本机 Chrome、Edge 或 Chromium。使用 nvm 时先在终端选择所需 Node 版本，再安装依赖。

```bash
git clone https://github.com/yuanmomoya/douyin-upload-mcp-skill.git
cd douyin-upload-mcp-skill
node --version
npm ci
npm test
```

`npm ci` 按锁文件安装依赖。`npm test` 运行本地回归测试，不上传或发布真实作品。

### 2. 配置 MCP 客户端

在支持 MCP 的客户端配置中添加，替换项目绝对路径：

```json
{
  "mcpServers": {
    "douyin": {
      "command": "node",
      "args": ["<项目绝对路径>/src/mcp-server.js"]
    }
  }
}
```

如果桌面客户端找不到 nvm 的 `node`，在终端执行 `command -v node`，把 `command` 改为输出的可执行文件绝对路径。升级或删除 Node 版本后，需要同步更新该路径。

`npm run mcp` 启动的是 stdio MCP 服务，通常由客户端启动；它不是 HTTP 网站，也不会启动发布任务。

使用支持 skill 的代理时，让代理读取本仓库 [SKILL.md](SKILL.md)，遵循 MCP 优先、脚本兜底的调用顺序。不同客户端的 skill 安装位置由各自配置决定。

### 3. 完成登录并核对账号

先调用 `douyin_check_login`，按返回的阶段推进：

| 阶段 | 下一步 |
|---|---|
| `qrcode` | 用户用抖音 App 扫描返回的二维码 |
| `sms_verification` | 工具尝试点击接收短信验证码，查看返回信息 |
| `sms_code_input` | 用户提供验证码，再调用工具并传入 `smsCode` |
| `sms_code_submitted` | 稍候再次检查登录结果 |
| `logged_in` | 核对实际账号和管理页，再执行发布 |

调用次数取决于现有会话和平台验证流程。返回状态与可见页面矛盾时，应进一步核查，而不是直接开始上传。

### 4. 发布一条视频

调用 `douyin_publish_video`。以下为定时参数示例；日期必须替换为执行时有效的未来时间：

```json
{
  "filePath": "/absolute/path/001-watermarked.mp4",
  "title": "001｜本集核心主题",
  "description": "本集核心主题\n系列名称·第001集。\n本集带你理解……\n#系列主题 #本集主题",
  "scheduleAt": "2027-01-01T19:00:00+08:00",
  "timeout": 600000
}
```

需要立即发布时省略 `scheduleAt`。这会执行发布操作，不是仅上传。示例中的 `timeout` 是视频上传等待时间，单位为毫秒。

## 定时发布规则与结果

当前代码要求 `scheduleAt` 包含 `+08:00`、精确到整分钟，并处于提交时刻的2小时后至14天内；同时需要非空 `title` 以便核验。执行时还应检查平台页面实际限制，上传时间较长时为预约窗口留出余量。

执行顺序为：上传完成 → 填写并回读文案 → 选择定时并回读时间 → 核对模式及状态 → 点击一次发布 → 到作品管理核验。

下表是 JS API 的结果字段；MCP 工具会将结果转换为文本提示，不保证原样返回全部字段。

| 返回结果 | 含义与处理 |
|---|---|
| `ok: true, status: scheduled` | 找到对应的待发布/审核记录，目标时间已核对；`published` 为 `false` |
| `status: submission_requires_verification` | 提交后仍未进入预期管理页；先查已有作品，不直接重传 |
| `status: schedule_unverified` | 管理页当前记录不满足唯一标题、时间或状态条件，需要进一步核查 |
| 抛出异常或 `ok: false` | 保存错误与页面证据；若发生在提交之后，先确认是否已经生成作品 |

`verifyScheduled()` 不负责全列表遍历，也不核对完整描述。批次调用方应加载相关记录，进一步比对描述、话题和作品身份。核验规则面向待发布状态，不能直接用来判断到点之后是否已公开。

立即发布沿用原有页面反馈逻辑，没有定时路径同等的作品时间核验；需要确认实际公开结果时应再查管理页。

## 批量上传与续传

完整流程见 [视频批量定时发布操作指南](docs/UPLOAD_WORKFLOW.md)。本包提供单条接口，批量排期和状态持久化由调用方负责。

1. 对照素材目录、历史清单和平台记录确定待上传范围，结合系列与作品身份判重。
2. 生成标题、描述、相关话题和明确到年月日时分的排期。
3. 建立 manifest，逐条保存 `pending`、`in_progress`、`scheduled` 或 `requires_verification` 状态。
4. 串行执行，一条核验成功后再上传下一条；结果不明先查平台，不自动重复提交。
5. 达到投稿上限或超出预约窗口时，记录未提交项，续传前重新检查时间有效性。
6. 最后刷新管理页，复核数量、唯一性、完整文案、话题和时间，保存结果及说明。

运行日志、截图及个人发布清单建议保存在已被 Git 忽略的 `batches/<批次名称>/`。平台已接收的定时任务不依赖本地电脑持续运行；只保存在本地清单里的任务仍需要后续上传。

## MCP 工具

| 工具 | 用途 | 参数 |
|---|---|---|
| `douyin_publish_video` | 立即或定时发布视频 | 必填 `filePath`；可选 `title`、`description`、`timeout`、`scheduleAt` |
| `douyin_publish_imagetext` | 立即或定时发布图文 | 必填 `filePaths`；可选 `title`、`description`、`scheduleAt` |
| `douyin_check_login` | 检查并推进登录 | 可选 `smsCode` |
| `douyin_probe` | 探测页面元素 | 无 |
| `douyin_screenshot` | 保存当前页面截图 | 无 |
| `douyin_navigate_to` | 导航到抖音页面 | `url`，可选 `timeout` |
| `douyin_reload_page` | 刷新页面 | 可选 `timeout` |
| `douyin_browser_info` | 获取托管浏览器连接信息 | 无 |

定时发布时 `title` 虽在 MCP schema 中为可选，运行时仍必须提供。图文 `filePaths` 按传入顺序处理，调用方需要提前排序。

## JS API 与 Demo

`src/index.js` 导出 `createDouyinSession()` 和 `disconnect()`。会话提供 `ops` 与 `page`；调用 `ops.publishVideo()` 或 `ops.publishImageText()` 之前应先检查登录。

| 需求 | JS 调用方式 |
|---|---|
| 定时视频 | `ops.publishVideo(filePath, { title, description, scheduleAt })` |
| 定时图文 | `ops.publishImageText(filePaths, { title, description, scheduleAt })` |
| 视频停在编辑页 | `ops.publishVideo(filePath, { title, description, draftOnly: true })` |
| 图文停在编辑页 | `ops.publishImageText(filePaths, { title, description, prepareOnly: true })` |

准备模式仅提供给 JS API，不是 MCP 发布工具的参数，不能与 `scheduleAt` 混用。网页暂存曾被观察为单份浏览器编辑缓存，连续上传可能覆盖它；不能把编辑缓存当成多个云端草稿。

需要分步操作时，从 `src/schedule.js` 导入 `setSchedule`、`submitScheduled` 和 `verifyScheduled`，沿用已有会话；独立调用提交函数前，调用方负责确认完整文案。

仓库中的 Demo **会执行真实的立即发布**。运行前修改脚本顶部的素材路径、标题、描述和按需使用的验证码，不要直接使用示例图片路径。仅验证安装请运行 `npm test`。

```bash
node src/demo.js
node src/demo-imagetext.js
```

## 配置

配置优先级为：`process.env` > `.env.development` > `.env` > 代码默认值。

仓库 `.env` 保存公共默认值；本地浏览器路径等配置放在已被 Git 忽略的 `.env.development`。运行中的 Daemon 已加载配置，修改后需要在合适时机重启托管会话才能生效。

| 变量 | 默认值 | 说明 |
|---|---|---|
| `BROWSER_PATH` | 自动检测 | Chrome / Edge / Chromium 可执行文件路径 |
| `BROWSER_DEBUG_PORT` | `40821` | 本机 CDP 端口 |
| `BROWSER_USER_DATA_DIR` | `~/.wjz_browser_data` | 浏览器资料目录；默认目录首次创建时尝试克隆系统浏览器资料 |
| `BROWSER_HEADLESS` | `false` | 首次登录需要可见窗口以便扫码 |
| `BROWSER_PROTOCOL_TIMEOUT` | `60000` | CDP 协议超时，毫秒 |
| `DAEMON_PORT` | `40225` | 本机 Daemon HTTP 端口 |
| `DAEMON_TTL_MS` | `1800000` | 闲置退出时间，毫秒 |
| `OUTPUT_DIR` | `./douyin-output` | 截图等输出目录 |
| `DOUYIN_URL` | `https://creator.douyin.com/` | 起始页面 |
| `DOUYIN_WORKSPACE_TAB` | 未设置 | 可选任务标签，隔离不同任务标签页 |

浏览器由 Daemon 按需管理。复用其他工具的 CDP 会话时，需核对实际端口、浏览器身份和可用性；仅修改端口不保证兼容。页面变化、会话失效或平台校验仍可能导致自动化停止，应保留证据并处理具体原因。

## 常见问题

| 现象 | 处理方法 |
|---|---|
| MCP 启动时找不到 Node | 使用 `command -v node` 的绝对路径配置客户端 |
| 标题或正文回读失败 | 检查编辑器内容及焦点；失败会停止发布，修复后重新核对 |
| 定时时间无效 | 检查时区、整分钟格式及剩余预约窗口 |
| 管理页找不到作品 | 检查筛选、分页和加载状态；不要直接重传 |
| 今天投稿次数达到上限 | 保存进度，额度恢复后继续，并检查排期是否仍有效 |
| 页面结构变化 | 查看实际页面，更新对应选择器并运行相关测试 |

## 开发与测试

```bash
npm test
```

测试覆盖时间窗口、非法日期、Mac/其他平台的输入快捷键模拟、多段正文与话题、回读失败、日期前导零、作品卡片结构、提交门禁、重复记录、不确定结果和 MCP 参数契约。测试不连接真实发布页面；真实平台兼容性仍需在获授权的任务中核验。

```text
MCP Client → mcp-server.js → index.js → browser.js → Daemon
                                ↓
                          douyin-ops.js
                          ├── editor.js
                          ├── schedule.js
                          └── operator.js → CDP → Browser → Douyin
```

| 文件 | 职责 |
|---|---|
| `src/mcp-server.js` | MCP 工具注册及 stdio 传输 |
| `src/index.js` | 统一会话入口 |
| `src/douyin-ops.js` | 登录、上传与发布业务流程 |
| `src/editor.js` | 标题、段落、话题输入与回读 |
| `src/schedule.js` | 定时配置、提交前检查、待发布记录核验 |
| `src/operator.js` | 页面定位、点击和输入原语 |
| `src/browser.js`、`src/daemon/` | 浏览器连接和生命周期管理 |

## 来源与许可证

原项目：[WJZ-P/douyin-upload-mcp-skill](https://github.com/WJZ-P/douyin-upload-mcp-skill)。本分支保留上游历史和 [AGPL-3.0](LICENSE) 许可证。

本项目支持 [LINUX DO](https://linux.do) 社区。
