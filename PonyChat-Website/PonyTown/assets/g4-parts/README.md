# G4 矢量工坊部件库

从 `pony-creator.html` 顶部打开 **G4 矢量工坊**，也可以用 `?mode=g4` 直达。HTTP 和 Android WebView 读取 `library.json` 与 `svg-bundle.json`，本地双击打开的页面读取包含同一套数据的 `library.local.js`。

`layout.json` 定义画布、母马和公马素体、各体型的槽位锚点以及图层顺序。`presets.json` 记录内置组合。新增零件时，把独立的左侧面 SVG 与对应条目放在同一个分类目录内，目录和 SVG 文件名使用 kebab-case。各目录的 `parts.json` 记录原始范围、部件锚点、在 320×320 舞台上的显示宽度，以及素材出处。部件锚点使用自己的 SVG 坐标系。

编辑器等比缩放零件后，将部件锚点与当前体型的槽位锚点重合。两种体型需要不同贴合位置时，用 `baseOffsets` 补充位移和缩放。指定 `colorMap` 可以将原色对应到特定调色槽，缺省时由生成器根据矢量形状面积和颜色推断。`linkedBack` 可将近翼和远翼关联。

生成器对渐变、蒙版和裁切路径的 ID 加前缀，并验证部件与预设的引用。打包资源只能引用同一 SVG 内的图形。

扩展部件来自本地电视动画木偶与道具图板。可用 `scripts/extract-g4-episode-parts.py --renderer <xfl_renderer.py>` 重新提取木偶部件，并用 `scripts/import-g4-animation-props.py` 重新导入节日配饰和标志。原始素材位置和出处随各部件记录。

在仓库根目录生成并核对资源。

```powershell
.\.venv\Scripts\python.exe PonyChat-Website/PonyTown/scripts/build-g4-parts.py
.\.venv\Scripts\python.exe PonyChat-Website/PonyTown/scripts/build-g4-parts.py --check
.\.venv\Scripts\python.exe PonyChat-Website/PonyTown/scripts/sync-g4-to-android.py
.\.venv\Scripts\python.exe PonyChat-Website/PonyTown/scripts/sync-g4-to-android.py --check
node --test PonyChat-Website/PonyTown/tests/*.test.cjs
```
