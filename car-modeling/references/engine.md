# 引擎用法和新车型扩展

## 车型入口

在 Codex 输入 `$car-modeling 小米 SU7`。技能负责消歧、查资料、建档、修改几何、运行脚本和检查成品。脚本本身只用本地预设或 JSON，未知车名以代码 3 返回 `needs_research`。看到此状态，继续按主技能查证，勿把建档工作交给用户。

在建模工作区执行下列命令，必要时将第一行换成技能的实际路径。

```sh
SKILL="${CODEX_HOME:-$HOME/.codex}/skills/car-modeling"
python3 "$SKILL/scripts/car.py" --list
python3 "$SKILL/scripts/car.py" "理想 MEGA Home" --studio
python3 "$SKILL/scripts/car.py" "小米 SU7" --quick
python3 "$SKILL/scripts/car.py" "理想 L6" --prepare
python3 "$SKILL/scripts/car.py" --spec ./车型.json --check
python3 "$SKILL/scripts/car.py" --spec ./车型.json --out ./样车-v1 --studio
```

- 默认创建 `projects/车型`，已有目录自动加版本号。`--out` 必须指向新目录。每个工程有独立 `engine/` 源码与锁文件。不要从技能目录内部启动默认输出。
- `--prepare` 只复制工程，适合先修改源码。`--check` 检查输入与版本。`--quick` 跳过纹理和遮蔽，只做结构预览。常规构建生成内嵌贴图 GLB、单文件离线网页、技术检查和验收清单。`--samples 48` 为默认遮蔽采样数，0 保留纹理但不烘焙遮蔽。`--studio` 另输出可编辑 Blender 和主图。可视验收由执行者逐项补齐。
- 使用 Node.js 22.12+、npm 和 Python 3.11+。首次 npm ci 需要依赖源或缓存。渲染用独立 Python 3.11 环境，优先 `--python /路径/bin/python`、`CAR_MODEL_PYTHON`、技能或工作区的 .venv，再探测当前解释器。缺依赖时在项目之外或工作区新建私有虚拟环境，不修改系统 Python。完整环境含 bpy 4.5，下载量较大。只做网页可单独安装 requirements.txt 中的 numpy 与 embreex。
- 离线网页内嵌脚本、摄影棚、网格、贴图与动作，需要 WebGL 2。首次打开会解压、编译着色器，软件渲染尤其慢。先检查开发者控制台和 `#loading.ready`，勿凭短暂白屏判断失败。

```sh
python3.11 -m venv .car-venv
.car-venv/bin/python -m pip install -r "$SKILL/assets/requirements.txt"
export CAR_MODEL_PYTHON="$PWD/.car-venv/bin/python"
```

## 新车型资料

以 [三厢轿车](../assets/cars/su7.json) 或 [SUV](../assets/cars/l6.json) 为字段示例，在工作区创建独立档案。不要编辑内置预设。生成器在项目内读取 `spec.json`，对非标车型可直接扩展源码。

| 字段 | 含义 |
| --- | --- |
| name / aliases / market | 品牌、车系、年款、配置及销售市场。aliases 只供内置检索，按全名或完整别名匹配，忽略大小写、空格和常规连字符。 |
| generator / stage | 新车填 parametric / prototype。mega-home / reference 绑定专用源码与基准数据。 |
| body / steering | sedan、suv、hatchback 或 mpv。left 或 right。 |
| size / tracks / frontOverhang | 毫米。依次为 [车长,不含镜体的车宽,离地总高,轴距]、[前轮距,后轮距]、前悬。轮距指左右轮心间距。留意不同配置的悬挂高度。 |
| tyre | [胎宽毫米,扁平比百分数,轮辋英寸]。按名义半径建轮组，前后异宽、承载压缩需另改 running.mjs 和验收。 |
| seats / doors | 例如 [2,3]、[2,2,3]。节点按物理左右，先 DoorFL、DoorFR，后 DoorRL、DoorRR 或 SlideL、SlideR，最后 Trunk 或 Liftgate。 |
| paint / interior / plate | 外漆、内饰均为 #RRGGBB。plate 可选，填英数字展牌。颜色依据实物，灯光下再校正。 |
| dash / quilt | central 中央屏，dual 仪表与中控，panoramic 连屏。quilt 为布尔值。 |
| sources / estimates | 前者为 [支持哪项,链接或本地证据] 数组，后者逐条写估算、缺图或未实现处。 |
| shape | 如下所述。所有比例从车头或地面起算。 |
| motion / viewer | 可选。按节点设定动作，或用 viewer.cameras 覆盖机位。 |

**shape**

- belt、floor 为腰线及舱地板高度占车高比例。windStart、windEnd、backStart、backEnd 是前挡下沿、前挡上沿、后挡上沿、后挡下沿占车长比例，依次递增。rows 是各排座垫中心的车长比例。doorCuts 三项是前门前界、两门分界和后门后界。
- roof、shoulder 可传入覆盖首尾、按横坐标递增的 [车长比例,高度比例,可选斜率] 点列。seams 可传三条 [高度比例,车长比例] 曲线，门界位置与 doorCuts 一并更新。将 [标定结果](calibration.md) 的 photo.seams 中 front、middle、rear 各自 normalized 的两列互换并按高度递增排序。保留腰线和门槛处的真实端点，剔除无法解释的重复点。尺度不确定的点不要盲套。
- lamp 为 bar 或 drop，spokes 为轮辐数。frameless 为无框门布尔值。gap、archClearance 以米计，tumble 是车窗横向收进与上升高度的比值。这些模板字段无法表达每款车的灯具、轮辋、门板和钣金特征，按图修订组件。
- motion 按节点设置，如 `{"DoorFL":{"angle":63,"seconds":1.6},"SlideL":{"out":0.19,"travel":1.02,"seconds":2.3}}`。角度用度，外摆和后移用米。以上仅为动画示例。摄像机 cockpit、row2、row3 使用 [眼点,目标,竖直视场角度数]，seam 是一组三维目标点。都是居中 GLB 米制坐标。MEGA 的源码内部使用自车头起算的设计站位，导出后转为居中坐标。
- 通用框架支持两到三排、每排一至三座、首排双座和四侧门。遇到其他结构只在本次项目副本增加新生成器分支。检查 engine/build.mjs、vehicle.mjs、closures.mjs、running.mjs、cabin.mjs、finish.py、studio.py、viewer.mjs 和 audit.mjs 中受影响的节点和动作。需新增验证，保留原基准。
- 新车型若已精修合格，把核图结果和独立源码保存在该车工程。只有专用结构、动作、材质及核图都已复核才可标记为展示模型。后续复建优先用该副本。要纳入共享库时为该车注册单独生成器与版本化数据，复测原有车型。

## 修订和验收

先另存工程，以下重建命令会重写当前副本中的同名输出。进入该副本后运行。P 指向渲染环境。标定用 ortho，常规 side 有透视。

```sh
P="$CAR_MODEL_PYTHON"
npm ci --prefer-offline --no-audit --no-fund
node engine/build.mjs
"$P" -B engine/finish.py raw.glb model.glb --samples 48
node engine/audit.mjs
"$P" -B engine/collision.py
node engine/pack.mjs
"$P" -B engine/studio.py --render --samples 32 --width 1600
"$P" -B engine/studio.py --render --no-save --view ortho --image ortho.png
"$P" -B engine/studio.py --render --no-save --view handle --image handle.png
"$P" -B engine/studio.py --render --no-save --view rear --frame 84 --image rear-open.png
"$P" -B engine/studio.py --render --no-save --view top --frame 84 --image top-open.png
"$P" -B engine/studio.py --render --no-save --view cockpit --image cockpit.png
```

使用 --studio 时额外生成 contacts.json。在 Blender 第 0、7、15、22、34、61、84 帧计算每扇活动门与 Cabin 内各网格的三角面相交，按帧记录部件对。查看命中最多的部件和开门后仍存在的交线。安装搭接、密封条和错误穿插须分别判断。它不覆盖门与门、轮拱、其他固定件、无交线的完全包含或两次采样之间的碰撞。build 日志按 glTF 资源计三角面，audit.json 按所有实例合计。

通用后排为 row2 或 row3，MEGA 专用 lounge 和 cinema。按需执行以下附加导出。

```sh
"$P" -B engine/usdz.py --closed --output closed.usdz
"$P" -B engine/usdz.py --output open.usdz
"$P" -B engine/film.py --device CPU --width 1040 --samples 7
```

USDZ 是开、闭两个静态姿态。电影为 24 fps、168 帧、7 秒无声开合演示。检查开合起止、无突跳，区分它与数字人讲解视频。重建后须更新验收单里的实测数值、确认项和未核项。脚本不会根据截图自动评级。

## 离线网页回归

可用 `scripts/check-viewer.mjs` 在独立 Chromium 进程复测生成页。使用本地已有的 playwright-core 和浏览器可执行文件，或单独在测试目录准备依赖。无需使用用户的浏览器资料和账号。

```sh
export CAR_PLAYWRIGHT="/绝对路径/node_modules/playwright-core"
export CAR_CHROME="/绝对路径/chrome-headless-shell"
node "$SKILL/scripts/check-viewer.mjs" "$PWD"
```

检查会在当前工程新建 web-check 开头的目录，保存截图和 test.json。指定 `--fast` 只看关键视图和全开。完整模式检查各门状态、反转、复位、布局越界、报错与外部请求。点选车身采用固定像素抽查，可能随车型变化而漏选，须看日志与截图复核。移动端尺寸模拟不等于实机性能测试。
