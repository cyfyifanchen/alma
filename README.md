<p align="right"><strong>简体中文</strong> &nbsp;·&nbsp; <a href="README.en.md">English</a></p>

<a href="https://cyfyifanchen.github.io/alma/film/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="integrations/everos/demo/film/summer-zh.jpg">
    <img src="integrations/everos/demo/film/summer-teaser.webp" width="100%" alt="上周那句话 · 基于 @yetone 的 Alma，接入 EverOS。点击进入 24 秒配乐放映页。">
  </picture>
</a>

<p align="center">
  <a href="https://cyfyifanchen.github.io/alma/film/"><b>▶ 夏日放映 · 看《上周那句话》配乐版 · 24 秒</b></a>　·　<a href="https://cyfyifanchen.github.io/alma/weekly/#try">在线改一句记忆</a>　·　<a href="integrations/everos/demo/film/README.md">跟着做一遍</a>　·　<a href="#本地运行">本地运行</a>　·　<a href="https://cyfyifanchen.github.io/alma/zh/">海边的一天</a>　·　<a href="https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep07">MP4 与字幕</a>
</p>

点白色圆键，画面和[《十点零五的海风》](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1)一起播放，再点就能暂停或继续。右下角可全屏，点左下角曲名可展开 Suno 播放器。下载版保留海浪和列车声。

# 跟 AI 说「以后」，我只想说一次。

基于 [@yetone 的 Alma](https://github.com/yetone/alma)，我接入了 [EverOS](https://github.com/EverMind-AI/EverOS)，做了这个独立版本 **Re:Alma**。

上周我说「以后只算已结算的订单，待付款别算」。这周换了个聊天，我故意把周报第一句写成「本周订单环比增长 20%」。

用同一批模拟订单，上午十点交稿，九点半触发 Alma 原有的主动问候。两次本地回放给出的提醒有个差别。

| 同一份草稿和订单汇总 | 默认问候的原话节选 |
| --- | --- |
| 原版 Alma | 待付款32笔，…再核对下结算状态 |
| 接入 EverOS Markdown | **本周实际成交是88笔——别写环比增长了** |

这批模拟订单里，下单量从 100 笔增加到 120 笔，确实涨了 20%。但其中 32 笔还没付款。按我上周的约定，要拿 88 和 100 比。**已结算订单跌了 12%。**

[看第 14 秒的两条提醒](https://cyfyifanchen.github.io/alma/film/?t=14) · [放大设置页](integrations/everos/demo/film/memory.png) · [按原始订单复算](integrations/everos/demo/film/README.md#复算周报)

如果我上周选的是另一种算法呢？

[![同一份订单表，改写和删除旧对话中的选择，看到不同的周报建议。](integrations/everos/demo/weekly/switch.gif)](https://cyfyifanchen.github.io/alma/weekly/#try)

打开[互动页](https://cyfyifanchen.github.io/alma/weekly/#try)，无需安装。试试只改上周那句话，或者删掉它。也可以点开那 32 笔明细，核对数字。

## 哪一步用到了记忆？

换到同一条审稿指令，原版把两种算法都算对了。接入 EverOS 后，模型只给出了我选过的那一句。把同一条 Markdown 记忆改成「待付款也算」，结论又回到了增长 20%。测试时没有改动原始聊天。

- **记忆**带回上周的决定。完整配置还用 Reflection 归档了早先的选择，手册只解释两种算法。
- **主动问候**在原有的 09:30 检查时准备上下文。我没有再次要求她审查周报。
- **本地核对程序**从模拟明细重算数字。没有可用的选择时先问我。已经交稿时，这项核对停止。

<details>
<summary>为什么还要核对数字？看没算对的例子和原始记录</summary>

在第一份表的完整配置里，模型提到了 88 笔，却问要不要写「增长10%」。在第二份表里，它又把 60 笔到 72 笔算成了增长 12%。所以录屏里的可复制首句来自[另附的核对程序](integrations/everos/demo/weekly/study/weekly-review/SKILL.md)。这个示例按两类明确的中文偏好判断，无法接管任意周报。它没有集成到默认问候，也不会发送消息。

两边都是本地 Qwen3-4B、相同模拟汇总和独立的 SQLite 数据库。旧聊天先运行过问候。测试没有开放日历、其他工具或自主搜索。原版已有记忆、搜索和主动问候。这里展示两份样本的回放，不能据此给整体记忆能力排名。

[默认问候](integrations/everos/demo/weekly/study/results/default.json) · [相同指令审稿](integrations/everos/demo/weekly/study/results/review.json) · [修改和删除的预览](integrations/everos/demo/weekly/study/results/full.json) · [第二份表](integrations/everos/demo/weekly/study/second/results/review.json) · [复现脚本](integrations/everos/demo/weekly/study/README.md)

</details>

## 如果临时取消复盘呢？

[海边的一天](https://cyfyifanchen.github.io/alma/zh/#try) 演示改期、换对话和取消。上午收到提醒，10:05 取消。手动开启「只跟进待办」后，后两次检查都跳过了生成。

有时用户没收到消息，模型却已经被调用了。新增的 **「只跟进待办」** 默认关闭。打开后，调度器在调用模型前先检查还有没有值得跟进的计划。这次回放中，原版和 EverOS 常规模式各请求生成 3 次，开启后只请求了 1 次。

<details>
<summary>展开三次检查的请求记录</summary>

| 模式 | 09:30 换对话 | 13:30 取消后 | 17:30 再换对话 | 生成请求合计 |
| --- | ---: | ---: | ---: | ---: |
| 原版 Alma | 1 | 1 | 1 | 3 |
| EverOS 常规模式 | 1 | 1 | 1 | 3 |
| **EverOS 只跟进待办** | **1** | **0** | **0** | **1** |

这组测试单独运行了 [Alma 调度器](integrations/everos/replay/dispatch.ts.in)，在本地测试连接上统计 `generate_response` 事件，没有调用付费模型。表格记录的是这个场景的生成请求数，不能据此推算日常费用或通知量。[查看中英文计数原件](desktop-native/internal/checkins/samples/)

</details>

## 问候之前，先看看她记住了什么

打开 **设置 → 主动问候 → 我的对话 → 立即预览**，就能看到下次问候可能用到的待办、偏好和手册片段，以及它们各自的来源。预览会同步已启用的本地记忆，一分钟后自动清除。预览期间不会请求模型或发送消息。

[![Alma 原生桌面设置中的“只跟进待办”开关和三条问候依据。截图使用模拟记录。](integrations/everos/demo/check-ins/zh-preview.png)](integrations/everos/demo/check-ins/zh-preview.png)

在 **体验示例** 里可以切换三个时刻，无需账号或模型。[早晨的依据](integrations/everos/demo/check-ins/zh-open.png) · [取消之后](integrations/everos/demo/check-ins/zh-cancel.png) · [再次换对话](integrations/everos/demo/check-ins/zh-restart.png)

## EverOS 在这里做了什么

- **[编辑记忆](integrations/everos/README.md#edit-memory-and-documents)**　可以添加、查询、更正、删除一条记忆，也能直接编辑 Markdown 的 `Content` 段落。原始聊天会保留。
- **[本地存储](integrations/everos/bridge.py)**　Markdown 保存正文，SQLite 记录来源、版本和删除状态，LanceDB 参与本地词汇检索。
- **[Reflection](integrations/everos/reflection.py)**　手动选中同一件事的多个版本，保留最新说法并归档旧版本。示例里，原定的复盘时间就这样退出了检索。
- **[工作区知识库](integrations/everos/runtime.py)**　导入 Markdown 手册，Alma 可以引用相关章节。文档本身不会触发问候。
- **[主动跟进](electron/personal/checkInMemory.ts)**　结合原始消息时间排列优先级，识别改期、完成、取消、拒绝提醒和上次未回复等情况。

<details>
<summary>EP06 存档 ·《海边的一天》短片，操作实录与素材包</summary>

[![切换三个时刻的无声录屏节选](integrations/everos/demo/check-ins/demo-zh.gif)](https://cyfyifanchen.github.io/alma/zh/#film)

[竖版发布片](integrations/everos/demo/check-ins/ReAlma-Film-zh-9x16.mp4) · [横版发布片](integrations/everos/demo/check-ins/ReAlma-Film-zh-16x9.mp4) · [15 秒竖版故事](integrations/everos/demo/check-ins/ReAlma-Story-zh-9x16.mp4) · [三格对比](integrations/everos/demo/check-ins/compare-zh.jpg) · [竖版实录](integrations/everos/demo/check-ins/ReAlma-Demo-zh-4x5.mp4) · [横版实录](integrations/everos/demo/check-ins/ReAlma-Demo-zh-16x9.mp4) · [离线示例和素材包](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep06)

上一期《海边的一天》沿用海岸插画，保留了当时的配乐。列车过桥，天色渐暗，已经取消的复盘没有再出现。30 秒无声实录展示运行中的 Go 组件，模型原文和生成请求数。[制作与复现](integrations/everos/showcase/)

</details>

## 本地运行

想先看效果，可以直接[打开示例](https://cyfyifanchen.github.io/alma/zh/#try)。网页和桌面设置页共用[同一份 Go 组件](desktop-native/internal/checkins/view.go)，只读取公开的测试记录。

这是独立的源码预览版，原版安装包不含这些改动。以下命令面向 macOS 或 Linux，需要 Git、Node.js 22+、pnpm 10、Bash、uv。运行桌面程序还需安装 [Go 和原生编译依赖](desktop-native/PACKAGING.md)。

```bash
git clone https://github.com/cyfyifanchen/alma.git
cd alma
pnpm install --frozen-lockfile
pnpm rebuild:node
pnpm build:server

export EVEROS_SOURCE="$(mktemp -d)/EverOS"
git clone --depth 1 --branch v1.8.0 https://github.com/EverMind-AI/EverOS.git "$EVEROS_SOURCE"
export ALMA_EVEROS_OWNER=synthetic
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof-zh"
```

上面的命令会跑一遍中文版对照。想试桌面界面，可以保留同一终端，在独立目录和未占用的本地端口启动。

```bash
export ALMA_DATA_DIR="$(mktemp -d)/alma-preview"
mkdir -p "$ALMA_DATA_DIR"
export ALMA_PORT=23971
export ALMA_EVEROS_OWNER=local-preview
integrations/everos/run.sh pnpm dev
```

《上周那句话》演示的是 Markdown 模式。复现这个配置时，在执行上面最后一行前，先运行 `export ALMA_EVEROS_INDEX=0`。省略它会启用完整本地索引。[逐步操作和原始证据](integrations/everos/demo/film/README.md)

试自己的对话时，在 Alma 里选好个人主对话、工作区和模型，启用记忆、自动检索、自动总结和主动问候，保留默认问候提示词。先在原对话运行一次预览或默认问候，再切换对话。打开「只跟进待办」需要单独操作。自定义提示词和原有调度时间保持不变。

**隐私和限制**　跨对话记忆按用户标识和工作区隔离，只同步符合条件的消息，不会批量导入全部历史。本地记忆文件为明文。真正执行问候时，选中的内容可能发给你配置的模型。中英文规则仍可能漏掉某些表达或混淆相似计划，重要日程请保留日历提醒。

**聊天归档和个人记忆分开存放。** 默认问候会跳过无痕对话和机器人房间的内部会话，即使关闭「只跟进待办」也一样。删除聊天或切到无痕后，问候会排除来自该聊天的自动记忆。旧的 EverOS 副本可能还在本机，想立即移除某条记录，可以按[记忆管理指南](integrations/everos/README.md#edit-memory-and-documents)单独删除。

[上一版周报短片](https://cyfyifanchen.github.io/alma/weekly/#film) · [EP06 素材](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep06) · [完整设置和记忆管理](integrations/everos/README.md) · [如何复现](integrations/everos/demo/check-ins/) · [EP01 初版记录](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [原项目说明](https://github.com/cyfyifanchen/alma/blob/395ab873e0a037cddbe57c071395e7cd45655111/README.md) · [MIT 许可](LICENSE)
