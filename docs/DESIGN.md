# Postboy — 技术方案与需求功能文档

> 版本：v0.2（MVP 阶段，技术栈已定为 Tauri 2）
> 定位：一个轻量的 Postman「少年版」桌面应用，先覆盖日常调试 API 的高频功能。

---

## 1. 项目目标

- 提供一个可发送 HTTP 请求、查看响应的桌面客户端
- 支持请求的保存、复用（Collections / History）
- 支持多标签页同时调试多个请求
- 本地优先：所有数据存在本地，不依赖账号与云服务
- MVP 目标：**能发请求、能看响应、能存请求**，界面简洁、启动快

非目标（现阶段不做）：
- 团队协作、云端同步
- Mock Server、自动化测试、监控
- gRPC / WebSocket / GraphQL 特化支持（后续可扩展）

---

## 2. 需求功能清单

### 2.1 P0 — MVP 必须实现

| 模块 | 功能 | 说明 |
|---|---|---|
| 请求构建 | HTTP 方法选择 | GET / POST / PUT / PATCH / DELETE / HEAD / OPTIONS |
| 请求构建 | URL 输入 | 支持带 query 的完整 URL；支持 http/https |
| 请求构建 | Query Params | 键值对编辑，启用/停用单行，与 URL 双向同步 |
| 请求构建 | Headers | 键值对编辑，启用/停用，常用 header 快捷插入 |
| 请求构建 | Body | none / form-data / x-www-form-urlencoded / raw(JSON、text、xml、html) |
| 请求构建 | Auth | Bearer Token、Basic Auth（写入对应 header） |
| 发送 | 发送/取消 | 发送请求；进行中可取消（reqwest abort） |
| 响应 | 状态与元信息 | 状态码、耗时、响应大小 |
| 响应 | Body 展示 | Pretty（JSON 自动格式化高亮）/ Raw / Preview（HTML/图片） |
| 响应 | Response Headers | 表格展示 |
| 响应 | 大小与超时限制 | 响应超过阈值提示；默认超时 30s 可配置 |
| 标签页 | 多标签 | 每个标签一个独立请求，可新建/关闭 |
| 集合 | 保存请求 | 保存到 Collection，支持命名、文件夹分组 |
| 集合 | 加载请求 | 点击集合中的请求，在标签页中打开并回填 |
| 历史 | 历史记录 | 自动记录最近 N 条（默认 100），可点击回填、可清空 |
| 持久化 | 本地存储 | Collections / History / 设置持久化到本地 |
| 体验 | 快捷键 | Ctrl/Cmd+Enter 发送、Ctrl/Cmd+T 新建标签 |

### 2.2 P1 — 第一批迭代

| 模块 | 功能 |
|---|---|
| 环境 | Environment 变量（`{{baseUrl}}`、`{{token}}`），dev/prod 切换 |
| 导入导出 | 导入/导出 Postman Collection v2.1 JSON（单向兼容即可） |
| 请求示例 | cURL 拷贝（从当前请求生成 cURL 命令） |
| 响应 | JSON Path / 关键字搜索；复制响应体 |
| 编辑器 | JSON 语法校验与错误提示 |

### 2.3 P2 — 后续考虑

- 代理设置、自签证书跳过验证（reqwest + rustls 可轻松支持 dangerous 配置）
- 请求脚本（Pre-request Script / Test 脚本）
- Mock Server
- WebSocket / gRPC
- 主题（暗色模式）

---

## 3. 技术选型

### 3.1 总体：Tauri 2 + React + TypeScript（前端）+ Rust（后端）

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| Electron + React | 生态最成熟；Node 发请求无 CORS | 包体 ~100MB、内存高 | 备选 |
| **Tauri 2 + React + Rust** | 包体 ~5-15MB、内存低；reqwest 网络控制力最强；系统 WebView | 业务逻辑要写 Rust；系统 WebView 各平台有差异 | ✅ 采用 |
| Wails + Go | 小包体、Go 网络层舒服 | 生态更小，v3 未稳定 | 备选 |
| 纯 Web | 最简单 | CORS 限制致命 | ❌ 不可行 |

选择 Tauri 的核心理由：
1. 包体与内存优势明显，符合「轻量少年版」定位
2. reqwest 对 TLS、代理、超时、取消、multipart 的控制力是所有方案中最强的，正好匹配 HTTP 客户端工具的需求（如 P2 的「跳过自签证书」在 reqwest 里很容易实现）
3. 团队有 Tauri 使用经验

### 3.2 技术栈明细

| 层 | 选型 | 理由 |
|---|---|---|
| 框架 | Tauri 2 | 轻量、Rust 后端 |
| 前端构建 | Vite + React 18 + TypeScript（严格模式） | Tauri 官方模板组合 |
| 样式 | Tailwind CSS | 快速搭建工具类界面 |
| 状态 | Zustand | 轻量，适合标签页/集合这类全局状态 |
| 代码编辑器 | CodeMirror 6（JSON/文本高亮） | 比 Monaco 轻，够用 |
| HTTP 客户端（Rust） | `reqwest`（rustls-tls 特性，禁用默认特性按需开启） | 异步、支持取消/超时/multipart/代理 |
| 异步运行时 | `tokio` | reqwest 依赖，Tauri 2 默认已带 |
| multipart | `reqwest::multipart` | 官方支持，自动处理 boundary |
| 序列化 | `serde` + `serde_json` | Rust 结构体 ↔ 前端 JSON |
| 持久化 | `tauri-plugin-store`（JSON 文件） | MVP 够用；量大再迁 SQLite（rusqlite） |
| 错误处理 | `thiserror` 定义错误枚举，序列化为结构化错误给前端 | 网络错误需分类（超时/DNS/拒连/TLS） |
| 打包 | Tauri 自带 bundler（dmg / nsis / AppImage / deb） | 无需额外工具 |

### 3.3 Rust 侧关键 crate

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-store = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
reqwest = { version = "0.12", default-features = false, features = ["rustls-tls", "multipart", "json", "stream"] }
tokio = { version = "1", features = ["full"] }
thiserror = "2"
base64 = "0.22"
```

---

## 4. 架构设计

### 4.1 进程模型

Tauri 的架构天然贴合本需求：**WebView 只负责 UI，所有网络与 IO 在 Rust 侧完成**，从根源上绕开 CORS。

```
┌──────────────────── WebView (React + TS) ────────────────────┐
│  标签页管理 / 请求编辑器 / 响应查看器 / 集合树 / 历史面板 / 环境   │
│  状态：Zustand stores（tabs, collections, history, env, ...）  │
│  只通过 invoke() 调用 Rust command，不做任何网络请求             │
└──────────────┬───────────────────────────────┬────────────────┘
               │ invoke("send_request", req)   │ invoke("load_data", ...)
┌──────────────▼───────────────────────────────▼────────────────┐
│                      Rust (tauri::Builder)                     │
│  commands/                                                     │
│   ├─ send_request      发送 HTTP 请求，返回 HttpResponse        │
│   ├─ cancel_request    通过 AbortHandle 取消进行中的请求        │
│   ├─ load_state / save_state  Collections / History / Settings │
│   └─ save_file         响应另存为（对话框 + 写文件）             │
│  http/                                                         │
│   ├─ client.rs   reqwest Client 构建（超时、重定向、TLS）       │
│   ├─ request.rs  HttpRequest → reqwest Request 组装            │
│   └─ error.rs    网络错误分类（timeout / dns / connect / tls）  │
│  store/  tauri-plugin-store 封装（原子写、损坏恢复）             │
└────────────────────────────────────────────────────────────────┘
```

### 4.2 核心数据流（发送请求）

1. Renderer 组装 `HttpRequest`（TS 类型），完成环境变量替换，`invoke("send_request", { request })`
2. Rust command：
   - 校验 URL scheme（仅 http/https）
   - 组装 reqwest 请求：method / url / query / headers / body（form-data 用 multipart，auth 转 header）
   - 创建 `tokio::sync::oneshot` + `AbortHandle`，把句柄存入全局 `Mutex<HashMap<requestId, AbortHandle>>`，供取消命令调用
3. 发送并计时：记录 status / 耗时 / 响应大小；body 读为 `Bytes`（限制最大 10MB，超出则截断并标记）
4. body 转 base64，连同 headers（注意多值 header 用 `(name, value)` 数组）序列化返回
5. Renderer 按 `content-type` 解码展示（JSON 美化 / 文本 / 图片 / HTML preview）
6. Rust 侧异步把请求快照写入 History store

> 取消设计：`send_request` 返回 `requestId`，前端「取消」按钮调用 `cancel_request(requestId)`；超时由 reqwest 的 `.timeout()` 与用户取消双路并存，两路触发都返回统一的 cancelled 语义。

### 4.3 Rust 侧数据结构（与前端 TS 类型一一对应）

```rust
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    pub id: String,
    pub name: String,
    pub method: String,
    pub url: String,
    pub params: Vec<KeyValue>,
    pub headers: Vec<KeyValue>,
    pub body: RequestBody,
    pub auth: Auth,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum RequestBody {
    None,
    FormData { params: Vec<KeyValue> },
    Urlencoded { params: Vec<KeyValue> },
    Raw { raw_type: RawType, raw: String }, // RawType: Json|Text|Xml|Html
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum Auth {
    None,
    Bearer { token: String },
    Basic { username: String, password: String },
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponse {
    pub request_id: String,
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<(String, String)>,
    pub time_ms: u64,
    pub size_bytes: usize,
    pub body_base64: String,
    pub content_type: String,
    pub truncated: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub kind: ErrorKind,   // timeout | dns | connect | tls | canceled | tooLarge | invalidUrl | other
    pub message: String,
}
```

> 前端 TS 类型放在 `src/types/`，与上述 Rust 结构用 serde `camelCase` 对齐；建议用 `specta`（Tauri 2 生态）从 Rust 自动生成 TS 类型，避免手写漂移。

### 4.4 目录结构

```
postboy/
├─ src/                          # WebView 前端
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ RequestPanel/           # URL栏、方法、Params/Headers/Body/Auth 子Tab
│  │  ├─ ResponsePanel/          # 状态栏、Body/Headers 展示
│  │  ├─ Sidebar/                # Collections / History
│  │  └─ Tabs/                   # 多标签栏
│  ├─ stores/                    # zustand: tabs, collections, history, env, settings
│  ├─ lib/                       # 变量替换、URL/Params 同步、curl 生成等纯函数
│  ├─ types/                     # 与 Rust 对齐的 TS 类型
│  └─ ipc/                       # invoke 封装（错误归一化）
├─ src-tauri/
│  ├─ src/
│  │  ├─ main.rs / lib.rs        # tauri::Builder、command 注册
│  │  ├─ commands/               # send_request / cancel_request / load_state / save_file
│  │  ├─ http/                   # client.rs / request.rs / error.rs
│  │  └─ store.rs                # tauri-plugin-store 封装
│  ├─ capabilities/              # Tauri 2 权限配置（store、dialog 等插件权限）
│  ├─ tauri.conf.json
│  └─ Cargo.toml
├─ docs/DESIGN.md
└─ package.json
```

---

## 5. 前端数据模型（TypeScript，与 Rust serde 对齐）

```ts
// src/types/index.ts

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

interface KeyValue {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

type BodyKind = 'none' | 'form-data' | 'urlencoded' | 'raw';

interface RequestBody {
  kind: BodyKind;
  params?: KeyValue[];                      // form-data / urlencoded
  rawType?: 'json' | 'text' | 'xml' | 'html'; // raw
  raw?: string;
}

type Auth =
  | { kind: 'none' }
  | { kind: 'bearer'; token: string }
  | { kind: 'basic'; username: string; password: string };

interface HttpRequest {
  id: string;
  name: string;
  method: Method;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  body: RequestBody;
  auth: Auth;
}

interface HttpResponse {
  requestId: string;
  status: number;
  statusText: string;
  headers: [string, string][];
  timeMs: number;
  sizeBytes: number;
  bodyBase64: string;
  contentType: string;
  truncated: boolean;
}

type ErrorKind =
  | 'timeout' | 'dns' | 'connect' | 'tls'
  | 'canceled' | 'tooLarge' | 'invalidUrl' | 'other';

interface AppError {
  kind: ErrorKind;
  message: string;
}

interface Collection {
  id: string;
  name: string;
  items: (CollectionFolder | HttpRequest)[];
}

interface CollectionFolder {
  id: string;
  type: 'folder';
  name: string;
  items: HttpRequest[];
}

interface HistoryEntry {
  id: string;
  request: HttpRequest;
  status: number | null;
  timeMs: number;
  createdAt: number;
}

interface Environment {
  id: string;
  name: string;
  variables: KeyValue[];
  active: boolean;
}
```

---

## 6. 关键技术点与难点

1. **multipart/form-data**：`reqwest::multipart` 构建，文本字段 `Part::text`；文件字段 MVP 只支持文本内容，P2 通过 dialog 插件读文件转 `Part::bytes`。boundary 由 reqwest 自动生成。
2. **变量替换**：发送前对 url/params/headers/body 做一次 `{{var}}` 扫描替换（纯前端函数即可）；未定义的变量标红提示但不阻塞发送。
3. **响应编码**：按 `content-type` 的 charset 解码文本（Rust 侧统一返回 base64，前端用 `TextDecoder` 解码，charset 支持比 Rust 侧简单）；JSON 前端 `JSON.stringify(obj, null, 2)` 美化并校验合法性。
4. **二进制响应**：图片直接 blob 预览；其他二进制通过 `save_file` command + dialog 插件「另存为」。
5. **取消与超时**：AbortHandle 注册到全局表，取消命令异步触发；reqwest `.timeout(Duration::from_secs(30))` 兜底。两路触发统一返回 `canceled` 错误。
6. **大响应**：Rust 侧读 body 时限制 10MB，超出标记 `truncated: true`，防止 WebView 内存爆炸。
7. **URL 与 Params 双向同步**：前端编辑 URL 时解析出 params 表格；编辑表格时重新拼回 URL（注意 `encodeURIComponent`）。
8. **系统 WebView 差异**：macOS WKWebView / Windows WebView2 / Linux WebKitGTK 行为略有差异；MVP 目标平台 macOS + Windows，Linux 出问题再处理。
9. **错误分类**：`reqwest::Error` 按 `is_timeout / is_connect / is_request` 等分类映射到 `ErrorKind`，前端按类型给出人话提示（如「DNS 解析失败，请检查域名」）。

---

## 7. 里程碑计划

| 阶段 | 内容 | 预估 |
|---|---|---|
| M1 骨架 | Tauri 2 + React 模板搭建、窗口、三栏布局（Sidebar / Request / Response） | 1 天 |
| M2 发请求 | Rust 侧 send_request command（方法+URL+Headers+raw body）、前端编辑器、响应展示（Pretty/Raw） | 2 天 |
| M3 完善 | form-data/urlencoded、Auth、取消、超时、错误分类、Params 双向同步、多标签 | 2-3 天 |
| M4 持久化 | tauri-plugin-store、Collections 保存/加载、History | 1-2 天 |
| M5 打磨 | 快捷键、JSON 校验、cURL 拷贝、暗色主题 | 2 天 |
| M6 发布 | 打包 dmg/exe、图标、自动更新（tauri-plugin-updater，可选） | 1 天 |

MVP 验收标准：能用它完成「配置一个带 token 的 POST JSON 请求 → 发送 → 查看 JSON 响应 → 保存 → 明天打开继续用」的完整闭环。

---

## 8. 风险与备注

- **CORS**：请求在 Rust 侧发出，WebView 不参与网络，天然规避 ✅
- **自签证书**：MVP 直接失败并提示；P2 用 reqwest 的 `danger_accept_invalid_certs` 加开关（rustls 下需对应特性）
- **系统 WebView 差异**：见 6.8，MVP 先锁定 macOS + Windows
- **tauri-plugin-store 数据损坏**：写入原子化（临时文件 + rename），启动解析失败则备份后重置
- **Postman 导入**：v2.1 的 body 类型多（file、graphql 等），MVP 只支持 raw / urlencoded / form-data(text) 的映射，其余忽略并提示
- **Rust 编译速度**：首次构建较慢（增量编译后可接受）；CI 出包建议用 GitHub Actions 的 tauri-action 缓存
