# FitGen 协作约定

- 默认使用简体中文交流、编写说明和注释。
- 批量删除文件前询问用户；安装依赖、配置新环境或修改现有环境前询问用户。
- 网站源码与静态资源统一在当前仓库维护，不要再创建一份人工同步的发布源码目录。
- 主页与普通模块直接编辑 `dist/`。OpenSim 四页正文编辑 `content/opensim-note/`，页面结构编辑 `templates/opensim-note.html`，然后运行 `python3 scripts/build.py`。
- 不要只修改 OpenSim 的生成 HTML；将输入 Markdown、模板与生成结果一起提交。
- 写入本地 Markdown 的行内公式使用 `$...$`，多行公式使用 `$$...$$`。
- 提交前运行 `python3 scripts/build.py` 和 `python3 scripts/check.py`；涉及交互或布局时再进行适当的浏览器检查。
- 媒体分片、`dist/media-manifest.js` 与加载器要配套保留。不要直接把被分片代替的音视频引用改成不存在的文件。
- 不依赖原作者的绝对文件路径；所需输入都放在仓库内，路径相对仓库或脚本定位。
- 日常通过分支和 Pull Request 协作。GitHub 是正式修改的汇合点；在别处产生的修改先同步回来。
- 只有用户明确要求发布时才更新现有 Site。保留 `.openai/hosting.json` 的 `project_id`、网址和访问设置，不另建 Site。
- GitHub 推送与 Sites 发布是两个独立动作。发布前检查两边源码历史，发生分歧时先合并，不能强制覆盖。
- 不把账号令牌、短期发布凭证、本机环境文件或本地运行记录提交到 Git。

## 模块 5 网页 Demo 制作规范

- 模块 5 的演示入口为 `dist/motion-transition-demo/motionbricks.html`。用下拉框选择相邻动作对。选项值、URL 片段和 `media/` 子目录共用组合名，如 `segment004_to_segment005`。切换组合后，两段视频都停在各自的首帧。
- 每组视频配同名的首帧 JPG。视频均为 30 FPS，只含一遍 1× 原速动作，到 B 结束。沿用模块 4 Demo 的深色样式，骨架画面保留正面、侧面和地面网格。
- 桌面和手机都采用单列布局。每个视频下方各有独立的播放按钮、当前时间和可拖动的动作时间轴。按各自的实际帧号标出动作 A、过渡和动作 B。
- 在本地 HTTP 预览中同时播放两段，交替拖动其中一条，核对画面、时间和阶段标签。播放中松手应从所选帧续播，暂停时松手应停在该帧，另一段保持自己的播放状态。现有短片通过 `Blob` 完整载入，支持在未实现 HTTP Range 的静态服务器上定位。
- `motionbricks.html` 比较 02 → 03、04 → 05、06 → 07。上方播放 `soma_cubic.mp4`，下方播放 `motionbricks.mp4`。两者共用 SOMA30 骨架及两端已知动作。按过渡实验仓库各组 `metrics.json` 填写 `data-gap-frame`（首个新增帧）、`data-b-frame`（插值版 B 首帧）和 `data-model-b-frame`（模型版 B 首帧）。模型自行预测帧数。
