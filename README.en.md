## Automate Douyin (TikTok China) Creator Platform via CDP — fully automated video & image-text publishing.

<p align="center">
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/">
    <img src="markdown/douyin.png" alt="Logo" width="150" height="150" style="margin: 0; border-radius: 24px;">
  </a>
</p>

<h1 align="center">Douyin Upload MCP Skill</h1>

<p align="center">
  <a href="#quick-start">Quick Start</a>
  ·
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/issues">Report Bug</a>
  ·
  <a href="https://github.com/yuanmomoya/douyin-upload-mcp-skill/issues">Request Feature</a>
</p>

<p align="center">
  English | <a href="./README.md">中文</a>
</p>

<br>

<p align="center">
  <img src="./markdown/example.png" alt="Douyin auto-publishing example" width="100%">
</p>

<p align="center"><em>▲ Fully automated video and image-text publishing via MCP tools</em></p>

<br>

# douyin-upload-mcp-skill

A CDP-based (Chrome DevTools Protocol) automation service for Douyin's Creator Platform, exposing tools via the MCP protocol for fully automated video and image-text publishing.

## Features

- **Video Publishing**: Upload video → wait for transcoding → AI cover recommendation → fill title/description → publish
- **Image-Text Publishing**: Upload multiple images → fill title/description → auto-select music → publish
- **Scheduled Publishing**: Schedule videos or image-text posts in Shanghai time, with pre-submit checks and verification in content management
- **Login Management**: QR code scan → SMS verification → code input, fully automated multi-step flow
- **Browser Hosting**: Standalone Daemon process manages Chrome lifecycle, auto-destroys after 30 minutes of inactivity

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Use as MCP Service (Recommended)

Add to your MCP client configuration:

```json
{
  "mcpServers": {
    "douyin": {
      "command": "node",
      "args": ["<absolute-path-to-project>/src/mcp-server.js"]
    }
  }
}
```

Or start manually:

```bash
npm run mcp
```

### 3. Run Demo Tests

```bash
# Video publishing
node src/demo.js

# Image-text publishing
node src/demo-imagetext.js
```

## MCP Tools

For reusable batch planning, copywriting, duplicate checks, recovery, and final verification, see the [video upload workflow (Chinese)](docs/UPLOAD_WORKFLOW.md). The package provides single-post APIs; callers orchestrate batches and persist their progress. Keep local manifests, logs, and screenshots under the git-ignored `batches/` directory.

Title entry uses native selection. Description entry clears the editor with the platform shortcut, types paragraphs and topic-only lines separately, and checks the resulting text before publishing.

### Core Publishing

| Tool | Description | Required | Optional |
|------|-------------|----------|----------|
| `douyin_publish_video` | Publish or schedule a video | `filePath` | `title`, `description`, `timeout`, `scheduleAt` |
| `douyin_publish_imagetext` | Publish or schedule image-text | `filePaths` | `title`, `description`, `scheduleAt` |

### Scheduled publishing

Pass `scheduleAt` to either publishing tool, for example `2026-10-31T20:00:00+08:00`. Replace this example with a date between two hours and fourteen days after execution. Use an explicit Shanghai offset (`+08:00`), whole minutes, and a `title` for verification.

A scheduled post is submitted to the platform and becomes public automatically at that time; it is not a draft. Omitting `scheduleAt` keeps immediate publishing. Success requires a unique matching title, the requested time, and a pending/review status in content management. Inspect uncertain submissions before retrying.

Images retain the order of `filePaths`; callers should sort filenames before passing the array. The current image-text title limit is 20 characters (30 for videos); check the actual page. Scheduled image-text publishing does not automatically select music.

For staged JavaScript operations, use `ops.publishVideo(filePath, {title, description, draftOnly: true})` or `ops.publishImageText(filePaths, {title, description, prepareOnly: true})` to stop in the editor. Then use `setSchedule`, `submitScheduled`, and `verifyScheduled` from `src/schedule.js`. Do not combine preparation mode with `scheduleAt`.

The web editor's temporary-save action was observed to use one browser cache slot. Another upload may replace it; editor state and local backups do not establish multiple independent cloud drafts.

### Validation

```bash
npm test
```

Tests cover scheduling boundaries, invalid dates, pre-submit checks, verification near release time, duplicate records, uncertain submissions, and the MCP schema. They never upload or publish real content.

### Login & Status

| Tool | Description | Optional |
|------|-------------|----------|
| `douyin_check_login` | Check login status and advance the login flow | `smsCode` |
| `douyin_probe` | Probe page element states | — |
| `douyin_screenshot` | Take a screenshot | — |

### Page Operations

| Tool | Description | Parameters |
|------|-------------|------------|
| `douyin_navigate_to` | Navigate to a Douyin URL | `url`, `timeout` |
| `douyin_reload_page` | Reload the page | `timeout` |
| `douyin_browser_info` | Get browser connection info | — |

## Login Flow

MCP does not support mid-call interaction, so login requires multiple calls to `douyin_check_login`:

```
Call 1 → phase: qrcode           → QR code screenshot saved, user scans
Call 2 → phase: sms_verification → Auto-clicks "Receive SMS code"
Call 3 → phase: sms_code_input   → Prompts for verification code
Call 4 → phase: logged_in        → Pass smsCode to complete login
```

## Architecture

```
MCP Client → mcp-server.js → index.js → browser.js → Daemon
                                ↓
                          douyin-ops.js → operator.js → CDP → Chrome → douyin.com
```

| Layer | File | Responsibility |
|-------|------|----------------|
| Protocol | `mcp-server.js` | MCP tool registration, stdio transport |
| Entry | `index.js` | Exposes `createDouyinSession()` |
| Business | `douyin-ops.js` | Douyin business orchestration (upload, fill, publish) |
| Atomic | `operator.js` | Low-level CDP operations (locate/click/type) with human behavior simulation |
| Connection | `browser.js` | Connects to Daemon to acquire browser instance |
| Daemon | `daemon/` | Standalone process managing browser lifecycle |

## Configuration

All configuration is done via environment variables or `.env` files. A `.env` template is provided in the project root — you can edit it directly.

**Priority order:** `process.env` > `.env.development` > `.env` > code defaults

> `.env.development` is git-ignored, making it ideal for local/private settings (e.g. browser path).

### Browser Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `BROWSER_PATH` | Auto-detect | Path to the browser executable (Chrome / Edge / Chromium). If unset, installed browsers are detected automatically by priority |
| `BROWSER_DEBUG_PORT` | `40821` | CDP remote debugging port. Multiple skills (e.g. gemini-skill) sharing the same port will share the same browser instance |
| `BROWSER_HEADLESS` | `false` | Headless mode. Keep `false` for first-time use to allow QR code scanning |
| `BROWSER_USER_DATA_DIR` | `~/.wjz_browser_data` | Browser user data directory for persisting login sessions, cookies, etc. On first run, it auto-clones from the system's default browser directory |
| `BROWSER_PROTOCOL_TIMEOUT` | `60000` | CDP protocol timeout (ms). Increase for long operations like video upload |

### Daemon Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `DAEMON_PORT` | `40225` | Daemon HTTP service port. Shared with gemini-skill |
| `DAEMON_TTL_MS` | `1800000` | Idle timeout (ms), default 30 minutes. After timeout, the browser is closed and the Daemon exits. It will auto-respawn on the next call |

### Other Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `OUTPUT_DIR` | `./douyin-output` | Output directory for screenshots, QR codes, etc. |
| `DOUYIN_URL` | `https://creator.douyin.com/` | Douyin Creator Platform homepage URL |
| `DOUYIN_WORKSPACE_TAB` | Unset | Optional task marker for a dedicated managed browser tab, isolating automation from manual navigation |

### Reusing OpenClaw's Browser Session

[OpenClaw](https://github.com/)'s default CDP port is **18800**. If you want to reuse OpenClaw's existing browser session, set `BROWSER_DEBUG_PORT` to `18800`:

```env
BROWSER_DEBUG_PORT=18800
```

**However, please note**: OpenClaw's browser session **does not include the Stealth anti-detection plugin**, making it less resistant to bot detection compared to browser instances managed by this project. This project uses `puppeteer-extra-plugin-stealth` to provide comprehensive anti-detection measures (hiding the webdriver flag, simulating real browser fingerprints, etc.), which better avoids Douyin's automated detection.

**Recommendation**: Unless you have specific needs, use the default port `40821` and let the project manage its own browser instance for the best anti-detection results.

## Tech Stack

- **puppeteer-core** + **puppeteer-extra-plugin-stealth**: CDP connection + anti-detection
- **@modelcontextprotocol/sdk**: MCP protocol implementation
- **Native Node.js HTTP**: Daemon micro-service

This fork is based on [WJZ-P/douyin-upload-mcp-skill](https://github.com/WJZ-P/douyin-upload-mcp-skill) and retains its original license.

## License

[AGPL-3.0](LICENSE)

## LINUX DO

This project supports the [LINUX DO](https://linux.do) community.
