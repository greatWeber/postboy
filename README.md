# postboy

postman 少年版 — 一个轻量的本地 API 调试客户端（Tauri 2 + React + Rust）。

## 功能（MVP）

- HTTP 请求构建：GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS，Query Params、Headers、
  Body（none / form-data / x-www-form-urlencoded / raw-JSON/Text/XML/HTML）、
  Auth（Bearer / Basic）
- 发送/取消、30s 超时、响应大小限制（10MB）
- 响应展示：状态码/耗时/大小、Body（Pretty/Raw/Preview）、Response Headers
- 多标签页、Collections、History
- 快捷键：`⌘/Ctrl+Enter` 发送，`⌘/Ctrl+T` 新建标签

## 开发

```bash
pnpm install        # 安装前端依赖
pnpm tauri dev      # 启动开发模式（首次会编译 Rust，需几分钟）
pnpm tauri build    # 打包（dmg / nsis / AppImage）
```

要求：Node 20+、pnpm、Rust 1.77+（stable）。

## 架构

- `src/` — WebView 前端（React + TypeScript + Tailwind + Zustand）
- `src-tauri/` — Rust 后端：`send_request` / `cancel_request` 两个 command，
  用 reqwest 发送请求（绕过 CORS），持久化用 tauri-plugin-store

详见 [docs/DESIGN.md](docs/DESIGN.md)。
