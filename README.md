# 3D-model

用 Three.js 生成车身、座舱和车门机构，在 Blender 中编辑与渲染。每款车都附带可直接打开的交互网页、带动画的 GLB、Blender 工程，以及生成它们的代码和检查记录。

**[在线选车](https://songyancui.github.io/3D-model/) · [A10 车身分件与尾门联动原理](https://songyancui.github.io/3D-model/docs/mechanics.html) · [下载整个仓库](https://github.com/songyancui/3D-model/archive/refs/heads/main.zip)**

| 理想 MEGA Home · 2026 款 | 零跑 A10 · 2026 款 505 激光雷达版 |
| --- | --- |
| [![理想 MEGA Home](projects/mega-home/model.png)](https://songyancui.github.io/3D-model/projects/mega-home/) | [![零跑 A10](projects/a10-v2/model.png)](https://songyancui.github.io/3D-model/projects/a10-v2/) |
| 七座 MPV，前门、双侧滑门和尾门可独立开合。进入驾驶位和二排，切换去顶俯视检查三排空间。 | 五座 SUV，四扇侧门和尾门独立开合，尾门带伸缩撑杆。可切换车漆、车灯与内饰视角。 |
| [进入 3D 展厅](https://songyancui.github.io/3D-model/projects/mega-home/) · [GLB](https://raw.githubusercontent.com/songyancui/3D-model/main/projects/mega-home/model.glb) · [Blender](https://raw.githubusercontent.com/songyancui/3D-model/main/projects/mega-home/model.blend) | [进入 3D 展厅](https://songyancui.github.io/3D-model/projects/a10-v2/) · [GLB](https://raw.githubusercontent.com/songyancui/3D-model/main/projects/a10-v2/model.glb) · [Blender](https://raw.githubusercontent.com/songyancui/3D-model/main/projects/a10-v2/model.blend) |
| [源码](projects/mega-home/engine) · [检查记录](projects/mega-home/验收.md) · [内门板](projects/mega-home/panels.png) | [源码](projects/a10-v2/engine) · [检查记录](projects/a10-v2/验收.md) · [20 张渲染图](https://songyancui.github.io/3D-model/projects/a10-v2/图册.html) |

## 离线看车

下载并解压仓库，双击根目录的 `index.html`。也可以只下载某一款车的独立网页，约 39–46 MiB。使用支持 WebGL 2 的浏览器，等模型解压和材质编译完成，拖动环视、滚轮缩放、点击车门。交互页已内嵌模型、灯光与代码，A10 实拍对照中的外链照片需要联网。

```sh
git clone --depth 1 https://github.com/songyancui/3D-model.git
cd 3D-model
python3 tools/verify.py
```

校验脚本只用 Python 标准库，检查文件摘要、动画数量、资源依赖，并将网页中的模型和灯光与独立文件逐字节比较。

## 从源码复建

- [建模技能](car-modeling/SKILL.md) 整理了查找同款资料、校准比例、搭建内外饰、验证车门和交互的流程。[引擎文档](car-modeling/references/engine.md) 说明参数和命令，[侧视标定](car-modeling/references/calibration.md) 说明如何用轴距、轮心和门缝对照实拍。
- [MEGA Home](projects/mega-home) 使用引擎自带的精修预设。[A10 v2](projects/a10-v2) 使用单独精修的车身、灯组、座舱和尾门代码，复建时直接用该工程的脚本。未知车型需要先整理规格和照片，再调整专用几何。预设列表里的 L6 和 SU7 是造型初稿。
- 需要 Node.js 22.12 或更新版本、npm 和 Python 3.11。完整渲染使用 bpy 4.5.3，首次安装和烘焙需要时间。以下命令从仓库根目录运行，在新目录下工作，保留发布文件。

```sh
python3 car-modeling/scripts/car.py --list
python3 car-modeling/scripts/car.py '理想 MEGA Home' --check
python3.11 -m venv .car-venv
export CAR_MODEL_PYTHON="$PWD/.car-venv/bin/python"
"$CAR_MODEL_PYTHON" -m pip install -r car-modeling/assets/requirements.txt
mkdir -p build
python3 car-modeling/scripts/car.py '理想 MEGA Home' --studio --out build/mega-home

# A10 请用新的工作副本，脚本会更新其中的模型、网页与渲染图。
cp -R projects/a10-v2 build/a10-v2
(cd build/a10-v2 && npm ci && PYTHON="$CAR_MODEL_PYTHON" bash engine/rebuild.sh)
```

建模入口为各车的 `engine/build.mjs`。运行 `finish.py` 处理材质与环境遮蔽，`pack.mjs` 打包离线网页，`studio.py` 生成场景和渲染图。Blender 时间轴的 0、84、168 帧分别对应闭合、全开和复位。静态 USDZ 可按 [MEGA 导出说明](projects/mega-home/验收.md) 在本机生成。

## 精度与许可

两款模型均按公开规格和照片制作，适合展示、学习和镜头预演。漆色、皮纹和机构尺寸有估算成分，缺少原厂 CAD 与实车测量。MEGA 在七帧抽检中存在门槛、密封件等网格接触，详见[记录](projects/mega-home/contacts.json)。A10 的 [372 组离散检查](projects/a10-v2/sweep.json) 未检出非预期交线。两者都不能用于生产装配或安全判定。

项目原创部分采用 [MIT 许可](LICENSE)。品牌、车辆设计和第三方素材的权利归各自权利人，详见[素材与依赖](THIRD_PARTY.md)。
