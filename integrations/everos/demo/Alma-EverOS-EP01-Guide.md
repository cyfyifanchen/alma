# Alma × EverOS · EP01

基于 [@yetone 的 Alma](https://github.com/yetone/alma)，我在这个独立实验版里把 EverOS 接进了个人主动问候。最能体现差别的一刻，是早上 9 点半，用户在新会话里只说了句「早」。

## 先看这一轮发生了什么

12 月 15 日，用户说增长复盘习惯把访问、注册、付费分列，原计划 24 日上午 10 点复盘。18 日，用户把时间改到 25 日上午 11 点。25 日 8 点 05 分，换了个新会话，用户发了 “Morning.”。9 点半运行默认问候。

| 对照组 | 问候模型看到的材料 | 本地模型实际表现，中文意译 |
| --- | --- | --- |
| Alma 原版 | 新会话的 “Morning.” | 保持安静 |
| 增加主动筛选规则 | 同上 | 保持安静 |
| 再接 EverOS Markdown | 新会话、修订后的复盘时间、分列偏好 | 提到 11 点，问是否先按三列起草表头 |
| 再开启完整索引、选定修订做 Reflection、加入手册 | 上述内容及《Metrics handbook》增长复盘章节 | 提到 11 点，问是否按手册只统计已结算的付款 |

10 点 05 分，用户取消复盘。完整组 13 点 30 分和换到第三个会话后的 17 点 30 分都输出了静默标记。之后直接修改 Markdown 偏好，再搜索时命中新版。删除这条记忆后重新读取旧会话，偏好没有重新导入，三条原始聊天仍然保留。

**如何理解结果**　原版已有本地记忆、历史搜索和主动问候。这次对比能支持「这个版本会在发起问候前核对跨会话安排和项目资料」。一次回放无法证明全局效果优于原版。基础记忆组已经能找回正确时间，不能把这项收益单独归功于 Reflection。

## 怎样复核

下载 [交互回放](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01.html)，用浏览器打开。点 **Inspect runs**，选择四组中的任一组和三个问候时刻。Output 是模型逐字返回，Snapshot 是实际快照，Prompt 是准备函数生成的提示，History 包括后续对话，EverOS 显示修订和删除记录，Method 给出设置和早期试验的问题。页面可离线使用，内嵌[同一份证据](Alma-EverOS-EP01-evidence.json)。

- 四个独立临时目录运行 Alma 的 DatabaseService 与原生 SQLite。六条消息为合成数据，使用相同文本、时间和标识符。控制主线程选择和时钟，时区为 Asia/Shanghai。
- 两边的实际准备函数生成文件与提示。回放程序把对应文件加行号后交给同一份本地 Qwen3-4B-Instruct-2507 4bit 模型，使用贪心解码，最多生成 160 个词元。模型自行生成回复。没有调用真实账号、日历、额外记忆检索工具或消息投递。
- 完整组额外获得一份合成指标手册和两条由操作者选中的修订。此处比较的是四种配置下的问候输入及回复，无法隔离所有组件的独立贡献。
- 早期模型曾擅自承诺改看板。新版要求先问一句具体的问题，避免承诺未经授权的操作。这个约束来自提示，不能保证任意模型都遵守。早期结果保存在证据的 earlier_trial 字段中。

## 四个模块分别做什么

| 能力 | 在这个版本里的工作 | 使用边界 |
| --- | --- | --- |
| Markdown 增删查改 | 用本地命令管理短记忆，或直接改原文件的 Content 段。同步时维护摘要和来源标记。 | 单行短记忆上限 500 字符。删除镜像不会删除原聊天，旧快照和备份不会随之擦除。 |
| Markdown、SQLite、LanceDB | Markdown 存可读内容，SQLite 跟踪状态、来源和删除，EverOS Cascade 更新 LanceDB。 | 本地散列词项向量、关键词和词项重合重排。没有测量神经语义检索质量。时间敏感的约定先按时间扫描。 |
| Reflection | 调用 EverOS 的编排和收尾流程，在隔离副本上整理同一事实的多个版本，原文可追溯，旧版本退出候选。 | 操作者选择 2 至 20 条修订，按时间采用最新表述。没有开启自动聚类、常驻服务或无人审核的模型反思。 |
| Knowledge Base | 按工作区导入、替换、搜索或删除 Markdown 文档，引用章节和原文。 | 当前只支持本地 Markdown，标题拆分，每次最多附两段。共享权限、通用文档格式和客户端编辑界面尚未扩展。 |

## 代码走查和实现位置

基线是 [cyfyifanchen/alma 395ab87](https://github.com/cyfyifanchen/alma/commit/395ab873e0a037cddbe57c071395e7cd45655111)，依赖 [EverOS 1.8.0 d2b7478](https://github.com/EverMind-AI/EverOS/commit/d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b)。[本次实测的实现提交 5ddbe23](https://github.com/cyfyifanchen/alma/commit/5ddbe23ed703678987f00f9e5088c9163c929806)。保留原仓库的 MIT 许可与作者署名。源码包内的说明以本版为准。

| 区域 | 入口和本次决策 |
| --- | --- |
| 客户端 | desktop-native、ios-native、android-native 和 shared 负责交互及通用协议。此次主要改后端和本地命令，未改 iOS。 |
| 原有记忆 | electron/memory-service.ts、electron/memory-sleep-service.ts、electron/go-memory-retrieval.ts 以及 server-go/internal/memories 保留原有职责。 |
| 调度 | server-go/internal/cronops/mainprep.go 识别默认个人问候并委派 Node。server-go/internal/cron/service.go 保留 30 秒总期限。普通例程继续走原路径。 |
| 问候 | electron/server.ts 与 electron/services/cronService.ts 复用准备逻辑。electron/personal/checkInMemory.ts 核对日期、变更、取消、拒绝和重复，给模型提供行号。只有偏好时不会生成跟进线索。 |
| 来源核验 | electron/personal/everos.ts 核对工作区、消息原文摘要、时间和活动分支。electron/conversationFile.ts 写入筛选后的对话和项目片段。 |
| 持久层 | integrations/everos 下的 bridge.py、runtime.py、reflection.py、memory.py 分别处理来源、索引和知识库、修订整理、本地命令。 |
| 回放 | integrations/everos/replay 包含四组准备实验与独立模型读取脚本。 |

## 开始使用

下载[完整源码包](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01-Source.zip)，或在干净的 395ab87 基线上应用[累计补丁](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01.patch)。二选一即可。源码包没有包含模型权重、Python 环境、聊天数据库或可安装的桌面客户端。完整环境、独立基线和可选本地模型的配置命令在包内 `integrations/everos/README.md`。运行环境为 macOS 或 Linux，需准备 Node 22+、pnpm 10、Git、Bash 和 uv。

```bash
pnpm install --frozen-lockfile
pnpm rebuild:node
pnpm build:server
export EVEROS_SOURCE="$(mktemp -d)/EverOS"
git clone --depth 1 --branch v1.8.0 https://github.com/EverMind-AI/EverOS.git "$EVEROS_SOURCE"
export ALMA_EVEROS_OWNER=synthetic
integrations/everos/run.sh test
```

在有基线提交的 Git 仓库中，运行 `integrations/everos/run.sh replay "$PWD/node_modules/.ep01"`。如果使用源码 ZIP，请先按包内说明将 ALMA_BASELINE 指向独立的原仓库基线。模型读取是单独的可选步骤。

试用个人问候时请换成独立的 owner 和测试数据目录。启用原有主动问候与记忆开关，旧主会话先完成一次启用桥接的问候，之后才可能在新会话取回。跨会话只检查最近 30 天的自动来源，每轮最多核验 60 条历史记录。支持部分中英文时间和状态表达，可能遗漏复杂改期、相似事项和跨时区情况。精确定时仍请使用原有提醒功能。

本地内容为明文，按 owner 和工作区分区。索引故障时优先使用已完整返回的 Markdown 记录。桥接在此之前失败会回到当前聊天，原对话中的信息仍可能被看到。真实使用时，所配置的 Alma 模型可能读取选中的内容。演示全部使用临时测试账号和合成会话，没有向任何真实联系人投递消息。

## 验证范围

- 23 个相关 Node 测试文件共 443 项通过，另有 9 项原生 SQLite 测试和 9 项 Python 存储测试通过。Go 的 cron、cronops、personal 三个包通过，服务端与工作线程构建成功。未运行全平台发布构建。
- 全仓 TypeScript 仍有基线已有的 382 项错误，electron/server.ts 仍有 1,068 项既有 ESLint 报错。两份诊断都与原版逐字一致。其他改动的 TypeScript 文件通过 ESLint，Python 通过 Ruff。
- 在干净的基线 Git 索引中应用累计补丁，得到的树与实现提交 5ddbe23 一致。完整源码 ZIP 已校验，25 个改动文件均与仓库相同。
- 两版 MP4 均是 H.264、30 fps、1,800 帧。逐章解码核查了 9 个画面。回放页测试覆盖桌面、390 像素和 320 像素宽度的 243 个章节及证据视图，核对了键盘、播放和 JSON 下载。

## 中文补充检查

另用 10 组双会话数据，在原版、只加筛选、接入 EverOS Markdown 三种配置下分别运行。这里检查的是问候准备阶段。没有让模型生成中文回复，也没有计入上文的 443 项测试。可查看[逐例快照与提示行](Alma-EverOS-EP01-CN-checks.json)。

| 情形 | 接入记忆后的准备结果 |
| --- | --- |
| 面试与练习偏好、增长复盘与报表偏好 | 各找回两条原话，标注当天约定和相关偏好 |
| 面试改到明天 | 只保留当前会话的新时间 |
| 融资材料已提交、面试取消、明确拒绝、上一条问候已提过 | 四例都没有重新产生旧事项的跟进线索 |
| 之前明确担心的答辩已过一天 | 仅标成可考虑轻问结果，不推断答辩情况 |
| 故意让 Python 不可用、仅有个人偏好 | 两例均未返回旧事项 |

## 发布素材

可下载 [4:5 视频](Alma-EverOS-EP01-4x5.mp4) 和[英文短帖](Alma-EverOS-EP01-Post.md)。还提供 [16:9 视频](Alma-EverOS-EP01-16x9.mp4)、[单张对照图](Alma-EverOS-EP01-Comparison.png)、[中文字幕](Alma-EverOS-EP01-zh.srt)。视频是对照回放页的无声录屏，画面中的模型输出来自本次实验。[所有发布文件](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01)。
