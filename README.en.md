## Publish and schedule videos and image-text posts on Douyin through MCP.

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

<p align="center"><em>▲ Video and image-text publishing via MCP tools</em></p>

<br>

# douyin-upload-mcp-skill

Control Douyin's Creator Platform through MCP: upload media, fill titles and descriptions, schedule posts, and inspect submission results. A local Daemon manages browser connections and lifecycle.

This repository is a fork of [WJZ-P/douyin-upload-mcp-skill](https://github.com/WJZ-P/douyin-upload-mcp-skill) and retains the original [AGPL-3.0 license](LICENSE). It adds scheduling verification, editor compatibility fixes, and a reusable workflow developed during batch uploads.

## Improvements in this fork

- **Scheduling**: Videos and image-text posts accept `scheduleAt`, with checks for the requested time, scheduled mode, and upload state before submission.
- **Platform verification**: Scheduled submissions require a unique matching title, the requested time, and a pending/review state. Verification handles both observed card layouts and zero-padded dates.
- **Mac input support**: Titles and times use native input selection. Descriptions use Meta+A on macOS and Control+A on other local platforms.
- **Editor readback**: Descriptions are entered paragraph by paragraph; topic-only lines are committed individually. Failed clearing or mismatched content stops the publishing flow.
- **Task tabs**: `DOUYIN_WORKSPACE_TAB` separates task tabs to reduce interference from manual navigation.
- **Batch guidance**: The [video upload workflow (Chinese)](docs/UPLOAD_WORKFLOW.md) covers copywriting, scheduling, duplicate checks, recovery, and final verification.

## Capabilities and boundaries

| Scenario | Current behavior |
|---|---|
| Video publishing | Single-file upload, recommended cover, title and description, immediate or scheduled submission |
| Image-text publishing | Upload images in the supplied order, immediately or on a schedule; the scheduled path does not add music automatically |
| Login | Detect and advance login stages; the user scans the QR code and supplies any required SMS code |
| Prepare an editor | JavaScript-only video `draftOnly` or image-text `prepareOnly`; no publishing submission |
| Batch uploads | Callers orchestrate single-post APIs serially and maintain manifests, schedules, duplicate checks, and progress |
| Pending-post verification | `verifyScheduled()` inspects currently loaded management cards; callers handle pagination and scrolling |

A successful scheduled submission means the platform accepted the task, which may still be under review. Review decisions, actual publication, and quotas are controlled by Douyin. Preparing an editor does not establish an independent cloud draft.

## Quick Start

### 1. Clone and install

Prepare Node.js, npm, and a local Chrome, Edge, or Chromium installation. If using nvm, select your Node version in the terminal before installing dependencies.

```bash
git clone https://github.com/yuanmomoya/douyin-upload-mcp-skill.git
cd douyin-upload-mcp-skill
node --version
npm ci
npm test
```

`npm ci` installs from the lockfile. `npm test` runs local regression tests without uploading or publishing real posts.

### 2. Configure your MCP client

Replace the project path in your MCP client configuration:

```json
{
  "mcpServers": {
    "douyin": {
      "command": "node",
      "args": ["<absolute-project-path>/src/mcp-server.js"]
    }
  }
}
```

If a desktop client cannot find nvm's `node`, run `command -v node` in your terminal and use that executable's absolute path as `command`. Update the path after removing or replacing that Node version.

`npm run mcp` starts a stdio MCP server, normally launched by the client. It is not an HTTP website and does not start a publishing task.

For agents supporting skills, load [SKILL.md](SKILL.md) and follow its MCP-first, script-fallback workflow. Skill installation locations depend on the client configuration.

### 3. Log in and confirm the account

Call `douyin_check_login` and follow the returned stage:

| Stage | Next action |
|---|---|
| `qrcode` | Scan the returned QR code with the Douyin app |
| `sms_verification` | The tool attempts to request an SMS code; inspect its message |
| `sms_code_input` | Supply the received code in another call using `smsCode` |
| `sms_code_submitted` | Check the login result again after a short wait |
| `logged_in` | Confirm the actual account and management page before publishing |

The number of calls depends on the existing session and platform checks. If the returned status conflicts with the visible page, investigate before uploading.

### 4. Publish a video

Call `douyin_publish_video`. This example schedules a post; replace the date with a valid future time at execution:

```json
{
  "filePath": "/absolute/path/001-watermarked.mp4",
  "title": "001｜Episode topic",
  "description": "Episode topic\nSeries name · Episode 001.\nThis episode covers…\n#SeriesTopic #EpisodeTopic",
  "scheduleAt": "2027-01-01T19:00:00+08:00",
  "timeout": 600000
}
```

Omit `scheduleAt` to publish immediately. This performs a publishing action, not just an upload. `timeout` is the video upload wait limit in milliseconds.

## Scheduling rules and results

The current implementation requires an explicit `+08:00` offset, whole minutes, a time between two hours and fourteen days after submission, and a nonempty `title` for verification. Check the actual platform limits and allow for upload time when choosing a slot.

The sequence is: finish uploading → fill and read back content → select scheduled mode and read back the time → check mode and upload state → click publish once → verify the management record.

The following fields belong to the JavaScript API result. MCP tools convert results into text messages and do not necessarily expose every field unchanged.

| Result | Meaning and next action |
|---|---|
| `ok: true, status: scheduled` | A matching pending/review record and the requested time were found; `published` is `false` |
| `status: submission_requires_verification` | The expected management page was not reached after submission; inspect existing posts before retrying |
| `status: schedule_unverified` | Loaded records do not satisfy the unique-title, time, and state checks; investigate |
| Exception or `ok: false` | Save the error and page evidence; if submission may have happened, check whether a post exists |

`verifyScheduled()` does not traverse the full list or compare the entire description. Batch callers must load relevant records and additionally check descriptions, topics, and post identity. Its rules apply to pending posts, not to confirming publication after the scheduled time.

Immediate publishing retains the original page-feedback logic rather than the scheduled path's title/time verification. Inspect management records separately when confirmation of actual publication is needed.

## Batch uploads and recovery

See the [full workflow (Chinese)](docs/UPLOAD_WORKFLOW.md). This package provides single-post APIs; callers handle batch scheduling and persistence.

1. Compare media files, historical manifests, and platform records to identify pending work. Include series and post identity in duplicate checks.
2. Prepare titles, descriptions, relevant topics, and explicit calendar timestamps.
3. Persist a manifest with `pending`, `in_progress`, `scheduled`, or `requires_verification` states.
4. Upload serially, verifying each post before proceeding. Inspect uncertain results before another submission.
5. Record unsubmitted items when quotas or scheduling-window limits intervene; validate timestamps again before resuming.
6. Refresh management records and verify count, uniqueness, complete content, topics, and times. Save the results and a batch report.

Store local logs, screenshots, and personal manifests under the git-ignored `batches/<batch-name>/` directory. Accepted scheduled posts do not require the local computer to remain running. Items saved only in a local plan still need to be uploaded.

## MCP tools

| Tool | Purpose | Parameters |
|---|---|---|
| `douyin_publish_video` | Publish or schedule a video | Required `filePath`; optional `title`, `description`, `timeout`, `scheduleAt` |
| `douyin_publish_imagetext` | Publish or schedule image-text | Required `filePaths`; optional `title`, `description`, `scheduleAt` |
| `douyin_check_login` | Check and advance login | Optional `smsCode` |
| `douyin_probe` | Inspect page elements | None |
| `douyin_screenshot` | Save a page screenshot | None |
| `douyin_navigate_to` | Navigate to a Douyin page | `url`, optional `timeout` |
| `douyin_reload_page` | Reload the page | Optional `timeout` |
| `douyin_browser_info` | Get managed browser connection information | None |

Although `title` is optional in the MCP schema, scheduling requires it at runtime. Image-text `filePaths` retain their supplied order; sort them before calling if needed.

## JavaScript API and demos

`src/index.js` exports `createDouyinSession()` and `disconnect()`. A session provides `ops` and `page`. Check login before calling `ops.publishVideo()` or `ops.publishImageText()`.

| Intent | JavaScript call |
|---|---|
| Scheduled video | `ops.publishVideo(filePath, { title, description, scheduleAt })` |
| Scheduled image-text | `ops.publishImageText(filePaths, { title, description, scheduleAt })` |
| Stop at the video editor | `ops.publishVideo(filePath, { title, description, draftOnly: true })` |
| Stop at the image-text editor | `ops.publishImageText(filePaths, { title, description, prepareOnly: true })` |

Preparation flags are JavaScript API options, not MCP publishing parameters, and cannot be combined with `scheduleAt`. The web editor's temporary save was observed to use a single browser cache slot; subsequent uploads may overwrite it. Editor caches do not establish multiple independent cloud drafts.

For staged operations, import `setSchedule`, `submitScheduled`, and `verifyScheduled` from `src/schedule.js` and reuse the existing session. Callers must verify the full description before invoking the standalone submission helper.

The demos **perform real immediate publishing**. Before running them, replace the media paths, titles, descriptions, and any needed SMS code at the top of each script. Do not use their example image paths unchanged. Use `npm test` to validate the installation without publishing.

```bash
node src/demo.js
node src/demo-imagetext.js
```

## Configuration

Priority: `process.env` > `.env.development` > `.env` > code defaults.

The tracked `.env` contains shared defaults. Put machine-specific settings in the git-ignored `.env.development`. A running Daemon has already loaded its configuration; restart the managed session at an appropriate point for changes to take effect.

| Variable | Default | Description |
|---|---|---|
| `BROWSER_PATH` | Auto-detect | Chrome / Edge / Chromium executable |
| `BROWSER_DEBUG_PORT` | `40821` | Local CDP port |
| `BROWSER_USER_DATA_DIR` | `~/.wjz_browser_data` | Browser profile directory; first creation of the default directory attempts to clone a system browser profile |
| `BROWSER_HEADLESS` | `false` | Keep a visible window for initial QR login |
| `BROWSER_PROTOCOL_TIMEOUT` | `60000` | CDP protocol timeout in milliseconds |
| `DAEMON_PORT` | `40225` | Local Daemon HTTP port |
| `DAEMON_TTL_MS` | `1800000` | Idle shutdown interval in milliseconds |
| `OUTPUT_DIR` | `./douyin-output` | Screenshot and output directory |
| `DOUYIN_URL` | `https://creator.douyin.com/` | Initial page |
| `DOUYIN_WORKSPACE_TAB` | Unset | Optional marker for a dedicated task tab |

The Daemon manages browsers on demand. When reusing another tool's CDP session, confirm its actual port, browser identity, and availability; changing the port alone does not guarantee compatibility. Page changes, expired sessions, and platform checks may stop automation. Preserve evidence and handle the specific failure.

## Troubleshooting

| Symptom | Action |
|---|---|
| MCP cannot find Node | Configure the absolute executable path returned by `command -v node` |
| Title or description readback fails | Inspect editor content and focus; publishing stops until the mismatch is resolved |
| Invalid scheduled time | Check the timezone, whole-minute format, and remaining scheduling window |
| Post not visible in management | Check filters, pagination, and loading; do not immediately upload it again |
| Daily submission quota reached | Preserve progress, resume after the quota resets, and revalidate the schedule |
| Page structure changed | Inspect the actual page, update affected selectors, and run relevant tests |

## Development and tests

```bash
npm test
```

Tests cover scheduling windows, invalid dates, simulated Mac/other-platform input shortcuts, paragraphs and topics, readback failures, zero-padded dates, card layouts, submission guards, duplicate records, uncertain results, and the MCP schema. They do not connect to real publishing pages. Live platform compatibility still requires verification during an authorized task.

```text
MCP Client → mcp-server.js → index.js → browser.js → Daemon
                                ↓
                          douyin-ops.js
                          ├── editor.js
                          ├── schedule.js
                          └── operator.js → CDP → Browser → Douyin
```

| File | Responsibility |
|---|---|
| `src/mcp-server.js` | MCP tools and stdio transport |
| `src/index.js` | Session entry point |
| `src/douyin-ops.js` | Login, upload, and publishing workflows |
| `src/editor.js` | Title, paragraph, and topic entry with readback |
| `src/schedule.js` | Time configuration, submission checks, and pending-post verification |
| `src/operator.js` | Page location, clicking, and input primitives |
| `src/browser.js`, `src/daemon/` | Browser connections and lifecycle |

## Origin and license

Original project: [WJZ-P/douyin-upload-mcp-skill](https://github.com/WJZ-P/douyin-upload-mcp-skill). This fork retains the upstream history and [AGPL-3.0](LICENSE) license.

This project supports the [LINUX DO](https://linux.do) community.
