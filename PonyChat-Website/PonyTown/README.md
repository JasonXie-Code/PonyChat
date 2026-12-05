# 像素小马谷 Ponyville

像素小马谷发布于 [pt.ponychat.org](https://pt.ponychat.org/)。PonyChat Android 的游戏入口在 App 内通过 WebView 加载同一个站点。

| 页面 | 入口 |
| --- | --- |
| 地图 | [ponyville-map.html](ponyville-map.html) |
| 创建角色 | [pony-creator.html](pony-creator.html) |
| 认证角色 | [certified-characters.html](certified-characters.html) |
| Android 入口 | 游戏页 → 像素小马谷，由 [PixelPonyActivity](../../Android-App/app/src/main/java/top/ponychat/webview/ui/games/PixelPonyActivity.kt) 加载线上地图 |

## 本地运行

在仓库根启动静态 HTTP 服务，浏览器打开 `http://127.0.0.1:8088/ponyville-map.html`。

```powershell
.\.venv\Scripts\python.exe -m http.server 8088 --bind 127.0.0.1 --directory PonyChat-Website/PonyTown
```

桌面可用方向键或 WASD 移动、Shift 切换小跑和漫步、Tab 进入拍照模式、Esc 退出。手机在地图上拖动呼出摇杆，轻点改变视线，同时支持缩放。地图提供小地图、地标和室内入口，以及昼夜灯光、码头、浅滩和环境互动。

## 维护与验证

`js/ponyville-app.js` 管理输入、场景切换和界面。`ponyville-world.js`、`ponyville-buildings.js`、`ponyville-terrain.js` 与 `ponyville-interiors.js` 维护地图数据与绘制。`ponyville-navigation.js` 维护地图导航，角色页面还使用 `certified-ponies.js` 与 `ponytown-*.js`。

网页发布会同时更新桌面浏览器和 Android WebView 的游戏内容。涉及两端的改动要分别核对键鼠与触屏、地图内外切换及拍照模式。Android 额外核对横竖屏、系统安全区和加载失败后的重试，构建步骤见 [Android README](../../Android-App/README.md)。
