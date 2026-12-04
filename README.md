# PonyChat

PonyChat 是一个以 My Little Pony 角色为核心的 AI 互动项目。你可以和角色聊天、一起写故事、玩角色扮演游戏，也可以在像素小马谷里探索和拍照。Android 客户端提供完整体验，网页版可以快速开始聊天或浏览认证角色。

[官网](https://www.ponychat.org/) · [下载 Android](https://www.ponychat.org/download/apk) · [网页聊天](https://www.ponychat.org/app) · [认证角色大厅](https://www.ponychat.org/character-hall) · [更新日志](https://www.ponychat.org/archive)

## Android 客户端

- **角色聊天**支持长期记忆、角色主动发消息、语音和图片。开启临时群聊后，角色会根据话题轮流接话，在道别时自然散场。普通聊天还支持自定义系统指令和结合当前场景的骰子随机事件。
- **创造模式**适合续写故事、整理设定和展开情节，每个创作会话有独立历史。「普通｜创造｜游戏」可以在聊天界面直接切换。
- **游戏模式**提供 Galgame 角色扮演。应用也内置中国象棋与斗地主。
- **像素小马谷**可以离线探索和拍照。Android 6.1.43 更新了地图，增加了夜景灯光、可进入的摊亭、可以点燃的篝火和拍照模式。

小马谷的夜间集市收摊和十瓶制保龄球已在开发分支实现。应用的发布进度见[官网更新日志](https://www.ponychat.org/archive)。

## 网页与子站

- **[MLP Music](https://music.ponychat.org/)** 提供曲目、不同演唱版本和伴奏浏览，支持播放队列和同步双语歌词。可查看乐谱 PDF，部分曲目可跟随播放进度阅读简谱或五线谱。
- **[MBTI 测验](https://www.ponychat.org/mbti)** 提供标准人格类型测验和小马情境测验。
- **[PonyDrive](https://drive.ponychat.org/)** 提供独立的网盘入口。语音合成实验见 [PonyChat Voice Lab](PonyChat-Website/TTS/PonyChat-Voice-Lab.md)。

## 源码与开发

| 模块 | 说明 |
| --- | --- |
| [Android 客户端](Android-App/README.md) | Kotlin 与 Jetpack Compose，含构建、版本与发布说明 |
| [对话后端](Backend/deploy/README.md) | FastAPI 与 SQLite，提供角色对话、记忆、语音、素材和管理 API |
| [主站与管理后台](PonyChat-Website/Main/PROJECT.md) | Vue 主站、轻量网页聊天、角色大厅和管理后台 |
| [音乐站](PonyChat-Website/MLP-Songs/PROJECT.md) | MLP Music 播放、歌词与乐谱 |
| [PonyDrive](Drive/README.md) | 独立网盘服务 |
| [Companion](Companion/README.md) | 面向自研 Android 设备的原型，用于设备观察、控制和验证 |

更多背景见[项目说明](PROJECT.md)和[开发文档索引](docs/README.md)。本地服务配置参考 [`.env.example`](.env.example)，密钥通过环境变量注入。

### 本地验证

在仓库根目录运行后端静态检查。

```powershell
python -m py_compile Backend\__init__.py Backend\__main__.py Backend\model_manager.py
```

在 `Android-App` 目录运行单元测试和 Debug 构建。

```powershell
.\gradlew.bat testDebugUnitTest
.\gradlew.bat :app:assembleDebug
```

在 `PonyChat-Website/Main/frontend` 目录安装依赖后构建主站。

```powershell
npm run build
```

## 许可证

项目代码采用 [MIT 许可证](LICENSE)。
