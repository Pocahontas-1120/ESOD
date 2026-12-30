# ESOD 项目网页说明

[打开项目网页](https://pocahontas-1120.github.io/ESOD/) · [四阶段交互](https://pocahontas-1120.github.io/ESOD/#explorer) · [实验图表](https://pocahontas-1120.github.io/ESOD/#additional) · [案例分析](https://pocahontas-1120.github.io/ESOD/#cases) · [实验视频](https://pocahontas-1120.github.io/ESOD/#video)

本项目围绕论文 [ESOD: Efficient Small Object Detection on High-Resolution Images](https://arxiv.org/pdf/2407.16424)（IEEE Transactions on Image Processing，2025）制作了一张英文交互网页。本文按页面顺序介绍设计思路、内容组织和操作方法，按钮名称沿用网页上的英文。

## 设计思路

> ESOD 把计算集中在哪些区域？选中了目标所在的区域，就一定能检测到它吗？

网页从一张路口航拍图出发。首页短片让读者先看到模型输出，Motivation 放大路牌旁的行人，Method 再把同一场景拆成四个处理步骤。选区覆盖了路口全部 44 个标注中心，最终只有 40 个标注与预测匹配。这一差距引出了后半页对 548 张验证图像的统计分析。

- **区分论文与复现。** 论文原图标明图号，小组重绘图注明依据，结果表分别列出 Paper 和 Our reproduction。读者可以据此追溯数据来源与评测条件。
- **让同一位置便于对照。** 切换架构图、方法模块和案例时，展示区域保持等高。四阶段交互固定步骤标题和控件位置，便于跟踪同一个目标在不同处理阶段的变化。
- **按需展开细节。** 结果区先展示精度与耗时相关的两张图，再提供完整的十二张图表。统计口径、分组数据和视频文字稿都可单独展开。
- **从统计回到具体目标。** 分析区的案例 B、C 可以直接返回交互区，对照选区和预测分数，检查两种不同的漏检情形。

## 网页结构与入口

全页采用单页滚动布局。下表中的链接直接打开网页对应位置，视频位于分析结论之后、引用与分工之前。

| 页面位置 | 内容 | 主要操作 |
|---|---|---|
| [首页与摘要](https://pocahontas-1120.github.io/ESOD/#top) | 论文信息、核心思路、路口预览和英文摘要 | 播放预览，打开论文、代码或交互区 |
| [01 · Motivation](https://pocahontas-1120.github.io/ESOD/#motivation) | 背景稀疏与目标过小这两个难点 | 切换案例，对照原图与局部细节 |
| [02 · Method](https://pocahontas-1120.github.io/ESOD/#method) | 两幅架构图、三个模块、六场景四阶段交互 | 选模块、换场景、逐步查看或自动播放 |
| [03 · Results](https://pocahontas-1120.github.io/ESOD/#results) | 论文与复现结果表、十二张实验图表 | 展开评测条件，按主题查看和放大图表 |
| [04 · Further Analysis](https://pocahontas-1120.github.io/ESOD/#analysis) | 覆盖率与召回率、三个案例及实验视频 | 查看分组数据，回查目标，按章节定位视频 |
| [Citation & Credits](https://pocahontas-1120.github.io/ESOD/#citation) | 论文引用、数据来源及成员分工 | 复制 BibTeX，访问原始资料 |

## 浏览与操作

- **电脑端**：点击顶部导航跳转，页面会标出当前板块。点击左上角 ESOD 返回首页。
- **手机端**：点击 Menu 展开导航。六场景缩略图可以左右滑动，宽表格可横向滚动。
- **查看细节**：点击图片角上的放大图标，用 ＋、− 调整比例，放大后拖动画面。Reset view 恢复初始视图，Close 或 Esc 关闭。四阶段交互中的 Zoom in 使用独立的局部放大镜。
- **离线浏览**：在仓库首页选择 **Code → Download ZIP**，解压后打开根目录中的 `index.html`。移动时保留同级的 `assets`、`js` 和 `styles` 文件夹。外部论文和代码链接需要联网。

## 首页 · Paper Overview 与 Abstract

**设计思路**：用同一路口的连续画面引出 “See more. Compute less.”。先看模型如何从完整画面逐步收缩计算范围，再读摘要中的研究背景与论文主张。

首页列出论文全名、八位原作者、期刊、卷号和年份。预览视频来自小组复现。下方 Abstract 保留论文英文摘要，涉及 VisDrone、UAVDT 和 TinyPerson 等数据集。本页的小组定量分析聚焦 VisDrone。

| 入口 | 操作与用途 |
|---|---|
| Paper | 打开论文 PDF，核对原图和实验表。 |
| arXiv | 打开论文摘要与版本信息。 |
| Code | 进入 Alibaba 的 ESOD 模型仓库。网页自身的源码见本文顶部链接。 |
| Interactive Demo | 直接跳到四阶段交互区。 |
| Play preview / Pause preview | 播放或暂停首页短片。如果浏览器未自动播放，可手动启动。 |
| Watch the full experiment (55s) | 跳到页尾完整实验视频。 |

## 01 · [Motivation](https://pocahontas-1120.github.io/ESOD/#motivation) — 为什么不对所有区域做同样多的计算？

**设计思路**：用两个案例分别解释背景占比和目标尺寸。观察主图的 Detail 标记，再对照局部放大图。

1. **Sparse Distribution** 展示论文 Fig. 1。车辆集中在道路附近，灰色网格为空。按 8 × 8 网格划分时，VisDrone 平均有 **73.7%** 的格子不含目标。这个比例描述空网格，不能直接当成模型节省的计算量。
2. **Tiny Objects** 展示小组复现的路口画面。点击第二个标签，寻找路牌旁的行人。放大后可以看到，行人只占很少的像素，直接缩小整张图可能丢失细节。

两个案例引出下一节的设计选择。模型保留高分辨率输入，在共享浅层特征后，只对部分区域做深层计算。

## 02 · [Method](https://pocahontas-1120.github.io/ESOD/#method) — 从全图特征到稀疏检测

**设计思路**：先用架构图定位各个模块，再通过单独的论文插图说明其作用，最后在真实场景中观察模型输出。

### Architecture and Key Components

默认显示 **Paper Architecture**。阅读论文 Fig. 4 时，先看下方的传统检测器 (b)，再沿着 (a) 的箭头查看 ESOD 在哪里加入目标搜索、切片和稀疏预测。点击 **Team Illustration** 切换到小组依据论文 Fig. 2 重绘的示意图，观察浅层特征如何复用、哪些区域继续进入后续网络。

点击模块名称切换论文插图和简短说明。默认选中 AdaSlicer。

| 模块 | 对应图片 | 重点观察 |
|---|---|---|
| ObjSeeker | Fig. 5 | 比较 Gaussian、SAM 和混合掩码。这些是训练目标，下一节的热力图展示模型实际预测。 |
| AdaSlicer | Fig. 6 | 对照均匀切片与自适应切片，观察如何将相邻目标放入特征块。小组运行采用 Fast AdaSlicer。 |
| SparseHead | Fig. 7 | 比较红星的分布，了解检测头怎样减少需要预测的位置。 |

### [Explore ESOD Step by Step](https://pocahontas-1120.github.io/ESOD/#explorer)

**设计思路**：先固定场景，逐步看模型做了什么。再固定步骤，切换场景，看目标的密度、光照和位置怎样影响选区与检测结果。页面读取预先生成的模型输出，切换步骤时无需重新运行模型。

| 步骤 | 画面与操作 |
|---|---|
| 1 · Original Image | 看完整输入图，先用肉眼找行人和车辆。模型在整幅图上提取浅层特征。 |
| 2 · Predicted Heatmap | 查看 ObjSeeker 的预测。越亮表示越可能有目标，亮度不代表具体类别。 |
| 3 · Selected Patches | 青绿色框显示被保留的特征块在原图上的位置。切片发生在特征图上。点击一个框查看局部。 |
| 4 · Detection Results | 不同颜色对应不同类别。点击预测框查看类别、分数和目标附近的画面。 |

**控制方式**

- 点击顶部步骤名称直接跳转，或用 Previous / Next 逐步切换。键盘焦点位于交互区时，可用 ← / → 前后切换，Home / End 跳至首尾。
- 点击 **Auto play** 循环播放，每步 **2 秒**，一轮约 8 秒。再次点击可暂停。Reset 停止播放，回到当前场景的第一步并重置局部视图。
- 点击下方缩略图切换场景，蓝框和勾号标识当前场景。切换会保留步骤，便于横向比较。
- 点击 **Zoom in** 打开局部放大镜。Focus target 返回指定目标，Patch 按钮切换局部区域。可选 2×、3×、4×，在放大图内拖动平移，用 Reset zoom 重置，Close 关闭。

**六个场景怎么选**

| 场景 | 建议观察 | 选区占比 | 已覆盖中心 / 标注 | 已匹配目标 / 标注 | 预测框 |
|---|---|---:|---:|---:|---:|
| Intersection | 默认路口，跟踪四个阶段的变化 | 42.0% | 44/44 | 40/44 | 46 |
| Sparse Parking Lot | 大片空背景下的局部选区 | 15.9% | 8/8 | 8/8 | 8 |
| Crowded Crossing | 密集路口中覆盖和匹配的差距 | 37.2% | 188/191 | 102/191 | 190 |
| Night Market | 夜间光照与人群聚集 | 44.4% | 89/101 | 53/101 | 71 |
| Outside the Patches | Case B，围栏旁的行人在选区外 | 30.2% | 59/65 | 48/65 | 66 |
| Below the Threshold | Case C，自行车被覆盖但预测分数偏低 | 33.7% | 90/90 | 50/90 | 75 |

**读懂统计栏**：Resolution 是原图尺寸，Patches 是特征块数量，Selected Area 是选区并集占原图的比例。Covered Centers 统计中心落在选区内的标注，Matched Objects 统计成功匹配的标注，Predicted Boxes 统计通过分数阈值的预测框。

以 Intersection 为例，46 个预测框中，达到分数要求只是匹配的第一步。还要检查类别是否相同、边界框重叠程度是否达标。最终 44 个标注中有 40 个匹配成功，因此有 **4 个标注未匹配**，不能用 46 减 40 计算漏检数。

## 03 · [Results](https://pocahontas-1120.github.io/ESOD/#results) — 准确率与效率如何权衡？

### Accuracy and Efficiency on VisDrone

**设计思路**：先在论文内部比较同一输入尺寸的两个模型，再看小组能否复现论文精度。表中 Input 表示图像长边像素数。AP、AP50 和 FPS 越高越好，GFLOPs 越低表示所计运算量越少。手机上可左右滑动查看全部七列。

| 来源 | 模型与输入长边 | AP | AP50 | GFLOPs | FPS |
|---|---|---:|---:|---:|---:|
| 论文 | YOLOv5 · 1,536 | 36.2 | 60.1 | 264.9 | 26.1 |
| 论文 | ESOD · 1,536 | 36.0 | 59.7 | 119.5 | 36.4 |
| 论文 | ESOD† · 1,920 | 37.9 | 62.3 | 180.6 | 28.6 |
| 小组复现 | ESOD · S1536 | 34.38 | 58.01 | — | — |

同为 1,536 像素时，论文中 ESOD 相比 YOLOv5 减少约 **54.9%** 的运算量，AP 下降 **0.2** 个点。† 表示两个维度均放大至 1.25 倍。小组在 548 张验证图像上的 AP 比论文同尺寸结果低 **1.62** 个点，AP50 低 **1.69** 个点。

展开 **Evaluation details** 查看评测条件。论文在 V100 上测 FPS，小组在共享 RTX A6000 上测前向推理与非极大值抑制（NMS）的耗时，每次使用 150 张图，批大小为 1。稀疏运算的计数不完整，因此表中未填写小组 GFLOPs。横线表示未报告，不能按零处理。

### [Explore All Experimental Results](https://pocahontas-1120.github.io/ESOD/#additional)

默认展示图 07 和 08。点击 **View All 12 Charts** 展开全部图表，按四个主题跳转。点击缩略图打开大图，用 Previous Chart / Next Chart 浏览。原始倍率下可按 ← / → 切图，放大后方向键用于平移。点击 Show Featured Charts 恢复精选视图。

| 编号与英文标题 | 推荐读法 |
|---|---|
| 01 · Training and Validation | 沿 50 个训练轮次查看损失与验证精度的变化。 |
| 02 · Class Performance | 比较类别 AP，汽车为 62.93，带篷三轮车为 17.59。 |
| 03 · Precision and Recall | 在 IoU 为 0.50 时，观察放宽分数阈值后精确率和召回率怎样变化。 |
| 04 · Object Count and Selected Area | 每个点是一张图。目标越多，选区面积总体越大，Spearman 相关系数为 0.66。 |
| 05 · Selected Area by Group | 比较稀疏、中等和密集三组的选区比例分布与中位数。 |
| 06 · Coverage and Recall | 在同一组中对照中心覆盖率和检测召回率，观察两者差距。 |
| 07 · Resolution and AP | 固定模型权重，输入长边由 1,024 增至 2,048 时，SparseHead 的 AP 从 29.12 升至 35.07。 |
| 08 · Accuracy and Latency | 对比六种配置。纵向看精度，横向看前向推理与 NMS 平均耗时。 |
| 09 · Head Comparison | 在 1,536 像素下比较默认检测头和 SparseHead，平均每图耗时分别为 113.9 和 112.5 毫秒。 |
| 10 · Recall by Object Size | 按目标大小分组，观察提高输入分辨率后哪些目标受益更多。 |
| 11 · Missed Detections | 查看未匹配目标的分组，其中 858 个目标中心在选区外。 |
| 12 · Confusion Matrix | 查看类别混淆。背景列表示漏检，背景行表示误检。 |

## 04 · [Further Analysis](https://pocahontas-1120.github.io/ESOD/#analysis) — 选对区域，是否就能检测到目标？

**设计思路**：先看全体验证集，再按密度分组，最后回到具体案例。面积按图像平均，覆盖率与召回率按标注数量计算。

| 指标 | 结果 | 怎样理解 |
|---|---:|---|
| Selected Area | **30.80%** | 每张图先算选区并集占比，再对 548 张图求平均。重叠区域只算一次。这个数不能直接换算成推理耗时。 |
| Center Coverage | **97.68%** | 38,759 个标注中，37,859 个中心落在选区内。 |
| Detection Recall | **71.87%** | 38,759 个标注中，27,856 个获得匹配。要求类别相同、交并比 IoU ≥ 0.50、预测分数 ≥ 0.25。 |

点击图 05、06 的放大图标，对比组间差异。展开 **How we measured coverage · View chart data** 可查看分组、统计方法及原始表格。

| 每图标注数 | 图像数 | 选区占比中位数 | 中心覆盖率 | 检测召回率 |
|---|---:|---:|---:|---:|
| Sparse · 1–29 | 96 | 17.20% | 95.82% | 74.91% |
| Medium · 30–99 | 341 | 30.97% | 97.56% | 73.65% |
| Dense · 100 及以上 | 111 | 40.77% | 98.03% | 69.03% |

密集组覆盖了更高比例的目标中心，召回率却更低。这里比较的是不同图像组的观察结果，不能据此认定扩大选区会降低召回率。

### 关键发现 · 92.13%

在 **10,903 个未匹配标注**中，有 **10,045 个**的中心位于选区内，即 92.13%。这个比例回答的是“已经漏掉的目标中，有多少中心其实被覆盖了”。它与全体标注的中心覆盖率 97.68% 使用不同的分母。

另有 42 个中心位于选区外的目标仍获得了匹配。判断单个目标时，要同时检查选区边界、预测框、类别和分数。

### [When Does Region Selection Succeed or Fail?](https://pocahontas-1120.github.io/ESOD/#cases)

依次点击三张案例缩略图。桌面端对照多幅图片，手机端在案例 B、C 中用 Annotation、Heatmap、Patches、Detections 切换同一位置的四种视图。

| 案例 | 观察与操作 | 可以得出的结论 |
|---|---|---|
| A · Beyond the Boundary | 论文 Fig. 12。对照红框车辆与黄色选区边界，再看热力图。 | 车辆的一部分伸出选区，仍被完整检测。切片前提取的特征可能携带边界外的信息。 |
| B · Outside the Patches | 小组复现。找到围栏旁被圈出的行人，点击 Inspect in Method Explorer，跳到第 3 步。 | 行人在全部选区之外，且没有匹配预测，符合选区阶段遗漏的情况。 |
| C · Below the Threshold | 小组复现。点击 Inspect in Method Explorer 跳到第 4 步，再点 Zoom in 检查自行车。 | 自行车框被完整覆盖，同类预测的 IoU 达标，但分数 0.225 低于 0.25，因而未显示为有效检测。 |

**Takeaway**：ESOD 能把计算集中在可能含有目标的区域。评估最终效果时，必须把“中心得到覆盖”和“目标成功匹配”分开统计。

## [Experiment video](https://pocahontas-1120.github.io/ESOD/#video) · 55 秒实验视频

完整视频把首页路口、模型四阶段和漏检行人串在一起。点击播放器的播放键开始。下方章节按钮可直接定位时间点。若视频处于暂停状态，定位后再点播放。展开 Transcript 可按时间阅读英文解说，Open in HD 打开 1080p 版本。

| 章节 | 画面重点 |
|---|---|
| 00:00 · Intersection | 观察路口边缘的行人和 44 个标注目标。 |
| 00:14 · Heatmap | 看 ObjSeeker 在哪些位置给出高响应。 |
| 00:20 · Patches | 看选区如何覆盖全部标注中心。 |
| 00:31 · Detections | 检查为什么仍有 4 个标注未匹配。 |
| 00:37 · Other scenes | 对照不同场景的选区大小。 |
| 00:43 · Missed pedestrian | 回看围栏旁位于选区外的行人，与 Case B 对照。 |

## [Citation & Credits](https://pocahontas-1120.github.io/ESOD/#citation) · 引用与分工

本节汇总[论文](https://arxiv.org/abs/2407.16424)、[模型代码](https://github.com/alibaba/esod)、[数据集](https://github.com/VisDrone/VisDrone-Dataset)与小组贡献，便于核对实验来源。

点击 **Copy BibTeX** 复制论文引用，出现 Copied 表示成功。若浏览器限制剪贴板访问，请选中引用文本手动复制。Paper、Official Code、Code revision 和 VisDrone2019-DET 分别指向论文、作者仓库、复现所依据的代码版本及数据集。点击 **Back to top** 返回首页。

| 成员 | 分工 |
|---|---|
| Wen Yang | 实验复现与可视化 |
| Yiyun Cui | 论文核对与英文写作 |
| Shengtai Jin | 方法示意图与交互模块 |
| Jinyi Ji | 网页设计、集成与对比分析工具 |

- 论文 Fig. 1、4–7、12 和 Table III 的选摘来自 Liu 等人的 ESOD 论文。论文原图中的 “Ours” 指论文作者，网页结果表中 “Our reproduction” 指课程小组。
- 航拍图像与标注来自天津大学 AISKYEYE 团队的 VisDrone2019-DET。复用时请保留署名，并核对 2019 版本的适用授权条件。
