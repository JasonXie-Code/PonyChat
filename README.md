<p align="center">
  <img src="docs/assets/intro/zh/hero.jpg" alt="PonyChat：把对话交给记忆，把陪伴交给时间" width="100%">
</p>

<h1 align="center">PonyChat</h1>

<p align="center">
  <b>接入最先进的智能网络，开启你的故事</b><br>
  与 My Little Pony 角色一对一聊天的 AI 伴侣
</p>

<p align="center">
  <a href="https://www.ponychat.org/">官网</a> ·
  <a href="https://www.ponychat.org/download/apk">下载 Android 版</a> ·
  <a href="https://www.ponychat.org/app">网页聊天</a> ·
  <a href="https://www.ponychat.org/character-hall">角色大厅</a> ·
  <a href="https://music.ponychat.org/">MLP Music</a> ·
  <a href="https://pt.ponychat.org/">像素小马谷</a> ·
  <a href="https://mbti.ponychat.org/">MLP MBTI</a> ·
  <a href="https://www.ponychat.org/archive">更新日志</a>
</p>

---

## 这是什么

她记得你说过的话，记得你输掉的那局，记得你不开心的那天。她不等你开口，她先找来。陪你打牌，陪你上战场；你倒下，她第一个跑来。角色虚拟，体验存心。

PonyChat 围绕 **人与角色** 的长期关系设计，而不是泛社交：大厅、角色主页和二创只服务于“发现角色”这件事。IP 长期聚焦 **My Little Pony**，不做泛二次元扩圈。完整体验在 **Android 客户端**，网页提供官网、轻量聊天、角色大厅与多个独立子站，**Companion** 则探索自研 Android 设备上的受控观察与操作。

> PonyChat 是 My Little Pony 同人项目，与 Hasbro 及作品版权方无关。

## 核心体验

<p align="center">
  <img src="docs/assets/intro/zh/capabilities.jpg" alt="PonyChat 核心体验" width="100%">
</p>

| 能力 | 说明 |
| --- | --- |
| 长期记忆 | 整理偏好、共同经历和关系线索，历史、摘要与长期记忆共同维持连续感 |
| 主动消息 | 角色主动问候、提起约定，支持定时跟进与多段推送 |
| 角色语音 | 普通对话可决定是否发语音，生成口语化脚本并带情绪提示，文字与语音同步显示 |
| 角色大厅 | 公开角色主页、封面与相册、16 型人格、角色档案；用户可创建私有或公开角色 |
| 小马世界知识 | 日常对话可注入 MLP 知识库（RAG），让故事更贴近角色所在的世界 |
| 游戏与陪玩 | Galgame、中国象棋、斗地主、离线像素小马谷；经典陪玩与语音识别链路 |

## 客户端一览

Android 客户端使用 Jetpack Compose 构建，完整体验以它为准。

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/assets/intro/screens/android-list.jpg" alt="角色列表与搜索"><br><sub><b>角色列表</b><br>常聊角色、搜索与最近会话</sub></td>
    <td align="center" width="25%"><img src="docs/assets/intro/screens/android-chat.jpg" alt="一对一聊天"><br><sub><b>一对一聊天</b><br>气泡、快捷操作与语音入口</sub></td>
    <td align="center" width="25%"><img src="docs/assets/intro/screens/android-story.jpg" alt="分层长回复"><br><sub><b>分层长回复</b><br>环境、行动与情绪分层呈现</sub></td>
    <td align="center" width="25%"><img src="docs/assets/intro/screens/android-modes.jpg" alt="会话模式"><br><sub><b>会话设置</b><br>普通｜创造｜游戏 一键切换</sub></td>
  </tr>
</table>

上方四张截图均来自 Android 6.1.45 的简体中文界面。

## 会话模式

<p align="center">
  <img src="docs/assets/intro/zh/modes.jpg" alt="普通、创造、游戏三种会话模式" width="100%">
</p>

- **普通**：日常私聊支持图片、长期记忆、主动消息、语音回复、自定义系统指令和场景骰子。临时群聊中，服务端按对话状态判断角色是否接话、何时散场。
- **创造**：独立的创作会话，可管理上下文与回复版本，不混入普通聊天记忆。
- **游戏**：好感度导向的 Galgame，环境、身体、心理分层描写；与普通长期记忆隔离。
- **剧情模式**（独立剧本、结局可重玩）仍在规划中。

## 不止是聊天

<p align="center">
  <img src="docs/assets/intro/zh/ecosystem.jpg" alt="PonyChat 生态版图" width="100%">
</p>

<table>
  <tr>
    <td width="50%"><a href="https://www.ponychat.org/character-hall"><img src="docs/assets/intro/screens/web-hall.jpg" alt="角色大厅"></a><br><b>角色大厅</b> — 浏览已发布的认证角色：头像、签名、MBTI、人气与档案。</td>
    <td width="50%"><a href="https://www.ponychat.org/app"><img src="docs/assets/intro/screens/web-chat.jpg" alt="网页聊天"></a><br><b>网页聊天</b> — 选一位角色，无需注册即可开始纯文本聊天。</td>
  </tr>
  <tr>
    <td width="50%"><a href="https://music.ponychat.org/"><img src="docs/assets/intro/screens/web-music.jpg" alt="MLP Music"></a><br><b>MLP Music</b> — 按季与专辑浏览曲目、演唱版本及伴奏，支持播放队列、双语歌词、乐谱 PDF 和部分曲目的跟谱。</td>
    <td width="50%"><a href="https://pt.ponychat.org/"><img src="docs/assets/intro/screens/ponytown-map.jpg" alt="像素小马谷"></a><br><b>像素小马谷</b> — 探索昼夜光影、室内场景、可进入的摊亭和可点燃的篝火，并用拍照模式记录游览。Android 支持离线探索。</td>
  </tr>
</table>

### 角色工坊与图鉴

<table>
  <tr>
    <td width="50%"><a href="https://pt.ponychat.org/pony-creator.html"><img src="docs/assets/intro/screens/ponytown-creator.jpg" alt="小马角色工坊"></a><br><b>小马角色工坊</b> — 体型与种族、发型、尾巴、五官表情、服饰与可爱标志，一键保存进小马谷。</td>
    <td width="50%"><a href="https://pt.ponychat.org/certified-characters.html"><img src="docs/assets/intro/screens/ponytown-certified.jpg" alt="认证角色图鉴"></a><br><b>27 位认证角色像素图鉴</b> — 核心主角团、皇家与镇民、小马驹与伙伴。</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/intro/screens/creator-presets.jpg" alt="G4 矢量工坊预设"><br><b>G4 矢量工坊预设</b> — 矢量小马预设，可导出全身 PNG、头像 PNG 与 SVG。</td>
    <td width="50%"><img src="docs/assets/intro/screens/android-creator.jpg" alt="Android 矢量工坊"><br><b>Android 矢量工坊</b> — 在 App 中自定义可爱标志、调整位置与大小。</td>
  </tr>
</table>

此外还有 [MLP MBTI](https://mbti.ponychat.org/) 与[标准 MBTI](https://standard-mbti.ponychat.org/) 测试、[语音实验室](https://voice.ponychat.org/cosyvoice)（CosyVoice / Qwen3TTS）、独立私人网盘 [PonyDrive](https://drive.ponychat.org/)，以及面向 OpenAI-compatible 接口的本地 LLM 聊天站。

## 技术架构

<p align="center">
  <img src="docs/assets/intro/zh/architecture.jpg" alt="PonyChat 技术架构" width="100%">
</p>

| 层 | 技术 |
| --- | --- |
| 后端 | FastAPI、SQLite（WAL）、邀请码 + HMAC Token、WebSocket 多端同步、Job 后台任务、定时备份 |
| 对话 | 认知链生成对话计划，本机 Gemma 12B 负责角色表达与外语词复核；长期记忆、摘要与主动消息调度 |
| 语音 | 本机 Qwen3TTS 为默认，CosyVoice 保留云端语音能力；服务端保存语音状态、字幕与短期缓存 |
| Android | Jetpack Compose + Material3、ViewModel + Repository、Retrofit / OkHttp（SSE）、WorkManager、Coil、CameraX |
| Web | Vue 3 + Vite 6 + Pinia，官网四语：简体中文、繁体中文、英文、俄文 |
| Companion | 自研设备 Runtime、Accessibility / 通知监听、Mobile MCP Controller；K2B / H618 Android 12 已完成首轮实机验证 |

> 部署形态：对话后端运行在自有主机，Server-CN 提供 App 的 HTTPS 入口，Server-USA 承载网页、网盘与音乐站并转发最新 APK。详见 [SERVER.md](SERVER.md)。

## 进展与规划

<p align="center">
  <img src="docs/assets/intro/zh/roadmap.jpg" alt="PonyChat 进展与规划" width="100%">
</p>

长期目标是从 AI 聊天平台演进为「追平网恋体验」的 AI 伴侣产品。能力边界、阶段说明与商业化里程碑见 [PROJECT.md](PROJECT.md)。

## 开发者与运维入口

开发与项目交接从 [文档索引](docs/README.md) 和 [工程状态](docs/PROJECT_STATUS.md) 开始。

| 路径 | 说明 |
| --- | --- |
| `PROJECT.md` | 产品定位、能力边界、目录说明和长期规划 |
| `SERVER.md` | 本机后端、CN IP 入口、USA 网页及 APK 下载运维 |
| `Android-App/README.md` | Android 构建、版本和模块说明 |
| `Backend/deploy/README.md` | 后端部署与远程测试要求 |
| `docs/README.md` | 项目维护文档索引 |
| `docs/PROJECT_STATUS.md` | Git、当前工作树与本机发布证据 |
| `PonyChat-Website/Main/PROJECT.md` | 官网、管理后台、PonyDrive 与构建结构 |
| [音乐站](PonyChat-Website/MLP-Songs/PROJECT.md) | MLP Music 播放、歌词与乐谱 |
| [PonyDrive](Drive/README.md) | 独立网盘的运行说明 |
| [PonyChat Voice Lab](PonyChat-Website/TTS/PonyChat-Voice-Lab.md) | 语音合成实验 |
| `Companion/README.md` | Companion 架构、Controller、安全边界和共享 H618 硬件库入口 |
| `.env.example` | 本地/生产环境变量模板，不包含真实密钥 |

<details>
<summary><b>当前运行状态与部署约定</b></summary>

- 长期部署约定（2026-09-10 用户确认）：**PonyChat 对话后端在本机 `P:\PonyChat` 运行**。日常“部署对话后端”指更新本机生产服务。2026-10-15 用户明确指定：**独立网盘服务及其文件放在 Server-USA**，见 [网盘运行说明](Drive/README.md)；网盘不依赖本机在线。操作前先读 [本机部署流程](Backend/deploy/README.md)。
- 模型服务与周期性 AI 整理的开关、检查和恢复步骤见 [模型调用暂停与恢复](docs/MODEL_CALLS_PAUSE.md)。
- Android 当前发布版本为 `6.1.45 / 471`，正式 API 使用 `https://39.101.74.217`。公网分发以 `/api/app/version` 与下载包核验为准，详见 [Android 构建与发布](Android-App/README.md)。
- 运行位置：聊天、语音网关、搜索和日志在本机 `P:\PonyChat`；Server-CN 提供 App 的 IP 入口，Server-USA 保留网页并转发本机最新 APK。详见 [当前运行拓扑](SERVER.md) 与 [迁移验收](docs/operations/local-backend-migration-20260909.md)。
- Companion：`0.1.0` 开发验证版已在 K2B/H618 Android 12 跑通系统应用、设备控制和 QQ 私聊首轮闭环；量产签名、OTA、设备内 Controller、长期稳定性与完整安全审计尚未完成。
- 语音：聊天默认使用本机 Qwen3TTS（8010）；本机 CosyVoice（18010）保留云端语音能力。

</details>

### 本地验证

从仓库根运行后端检查：

```powershell
.\.venv\Scripts\python.exe -m py_compile Backend\__init__.py Backend\__main__.py Backend\model_manager.py
.\.venv\Scripts\python.exe -m pytest Backend/tests/test_local_apk.py Backend/tests/test_temp_group_auto_continue.py -q
```

Android 单元测试与构建：

```powershell
cd Android-App
.\gradlew.bat testDebugUnitTest
.\gradlew.bat :app:compileDebugKotlin
.\gradlew.bat :app:assembleDebug
```

官网前端构建：

```powershell
cd PonyChat-Website\Main\frontend
npm run build
```

仓库当前使用集中管理的前端依赖目录；若 Node 的 ESM 解析无法通过 `NODE_PATH` 找到 `vite`，应先让本目录的 `node_modules` 指向已安装依赖，再运行构建，不要把依赖或 `dist/` 提交到 Git。

### 介绍图片

本页与官网使用的介绍图位于 [`docs/assets/intro/`](docs/assets/intro/)。信息图由 [`scripts/docs/build_intro_images.py`](scripts/docs/build_intro_images.py) 从 HTML 模板渲染（中文 `zh/`、英文 `en/`），截图保存在 `screens/`。更新界面或文案后重新运行脚本即可。

### 密钥

仓库内模型配置只保留 `${ENV_NAME}` 占位符。真实密钥通过 `.env`、systemd `EnvironmentFile` 或部署环境变量注入，不提交到 Git。

已有密钥如果曾进入本地 Git 历史，上传 GitHub 时应使用干净快照分支或重写历史，避免把旧提交中的密钥带到远程。

### 许可证

项目代码采用 [MIT 许可证](LICENSE)。

---

## English summary

**PonyChat** is an AI companion built around one-on-one conversations with *My Little Pony* characters. Characters remember what you told them, reach out first, speak with their own voices, and play games with you. The complete experience lives in the **Android app**; the website offers a lightweight web chat, a character hall, and several standalone sites (MLP Music, Pixel Ponyville, MLP MBTI, Voice Lab, PonyDrive). **Companion** explores controlled device actions on our own Android hardware.

<p align="center">
  <img src="docs/assets/intro/en/capabilities.jpg" alt="PonyChat core experience" width="100%">
</p>

<p align="center">
  <img src="docs/assets/intro/en/ecosystem.jpg" alt="PonyChat ecosystem" width="100%">
</p>

- **Try it:** [ponychat.org](https://www.ponychat.org/) · [web chat](https://www.ponychat.org/app) · [character hall](https://www.ponychat.org/character-hall) · [Android APK](https://www.ponychat.org/download/apk)
- **Stack:** FastAPI + SQLite backend, Jetpack Compose Android app, Vue 3 + Vite website (Simplified Chinese, Traditional Chinese, English, Russian), local Gemma and Qwen3TTS/CosyVoice for expression and speech.
- **Status:** Android 6.1.45 is released; long-term memory and proactive messages are done, voice and companion play are in progress, and game AI / device control is in validation. See the [roadmap](docs/assets/intro/en/roadmap.jpg).

PonyChat is an unofficial fan project and is not affiliated with Hasbro or the owners of *My Little Pony*.
