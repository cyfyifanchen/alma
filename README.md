<p align="right"><strong>简体中文</strong> &nbsp;·&nbsp; <a href="README.en.md">English</a></p>

[![Re:Alma · 我只说了声早。](integrations/everos/demo/check-ins/hero-zh.jpg)](https://cyfyifanchen.github.io/alma/zh/)

<p align="center">
  <a href="https://cyfyifanchen.github.io/alma/zh/#reel"><b>看 24 秒发布片</b></a> &nbsp; · &nbsp;
  <a href="https://cyfyifanchen.github.io/alma/zh/#try">亲手试一遍</a> &nbsp; · &nbsp;
  <a href="https://cyfyifanchen.github.io/alma/zh/#film">30 秒操作实录</a> &nbsp; · &nbsp;
  <a href="#本地运行">本地运行</a> &nbsp; · &nbsp;
  <a href="https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep05">素材包</a>
</p>

基于 [@yetone 的 Alma](https://github.com/yetone/alma)，我接入了 [EverOS](https://github.com/EverMind-AI/EverOS)，做了这个独立版本 **Re:Alma**。

复盘改到 11 点，我只想说一次。后来取消了，我也只想说一次。

[**09:30**](https://cyfyifanchen.github.io/alma/zh/#try)　新对话里，我只说了声“早”。她找到了改到 11 点的复盘、我习惯的三列报表，以及《指标手册》里哪种订单算付费的那一行。

[**13:30**](https://cyfyifanchen.github.io/alma/zh/?at=1330#try)　我在 10:05 取消了复盘。开启「只跟进待办」后，下午这次检查在请求模型之前就停了下来。

[**17:30**](https://cyfyifanchen.github.io/alma/zh/?at=1730#try)　又换了一个对话。我说“我回来了。”她没有把已经取消的复盘再提一遍。

这是独立源码预览版。演示使用十天模拟对话，未发送真实消息。

## 同一句“早”，两份上下文

[原版 Alma](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111) 已经有记忆、搜索和主动问候。这次对比的是默认个人问候在 09:30 交给模型的内容。原版只带上新对话里的“早。”，接入 EverOS 后还带上了改期、报表偏好和《指标手册》中的一条规则。

**Re:Alma · 本地 Qwen3-4B 的原始回复**

> 增长复盘今天上午11点，记得把“付费”列只包含已结算订单，按你之前说的三列结构来。要我先搭个草稿吗？

<details>
<summary>查看原版回复和两种语言的完整记录</summary>

**原版 Alma · 395ab87**

> 早！今天有件事要确认一下——你之前说想和我同步下项目进度，我看到你昨天发了“需要整理一下需求文档”，还没来得及跟进。要不要现在开个短会，咱们把重点列出来？

“需求文档”没有出现在输入里。另一次独立的英文测试中，原版输出了静默标记。四种配置各用独立的 SQLite 数据库，模型没有工具、日历或额外搜索。这里展示单次可复现输入下的结果，换模型或提示词，回答可能不同。

[中文输入与输出](integrations/everos/demo/check-ins/readout-zh.json) · [英文输入与输出](integrations/everos/demo/check-ins/readout-en.json) · [测试方法](integrations/everos/demo/check-ins/README.md#two-measurements)

</details>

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
<summary>海边的一天 · 发布片、操作实录与素材包</summary>

[![切换三个时刻的无声录屏节选](integrations/everos/demo/check-ins/demo-zh.gif)](https://cyfyifanchen.github.io/alma/zh/#film)

[竖版发布片](integrations/everos/demo/check-ins/ReAlma-Film-zh-9x16.mp4) · [横版发布片](integrations/everos/demo/check-ins/ReAlma-Film-zh-16x9.mp4) · [15 秒竖版故事](integrations/everos/demo/check-ins/ReAlma-Story-zh-9x16.mp4) · [三格对比](integrations/everos/demo/check-ins/compare-zh.jpg) · [竖版实录](integrations/everos/demo/check-ins/ReAlma-Demo-zh-4x5.mp4) · [横版实录](integrations/everos/demo/check-ins/ReAlma-Demo-zh-16x9.mp4) · [离线示例和素材包](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep05)

24 秒的《海边的一天》沿用海岸插画，配上原创钢琴与弦乐。列车过桥，天色渐暗，已经取消的复盘没有再出现。30 秒无声实录展示运行中的 Go 组件、模型原文和生成请求数。[制作与复现](integrations/everos/showcase/)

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

试自己的对话时，在 Alma 里选好个人主对话、工作区和模型，启用记忆、自动检索、自动总结和主动问候，保留默认问候提示词。先在原对话运行一次预览或默认问候，再切换对话。打开「只跟进待办」需要单独操作。自定义提示词和原有调度时间保持不变。

**隐私和限制**　跨对话记忆按用户标识和工作区隔离，只同步符合条件的消息，不会批量导入全部历史。本地记忆文件为明文。真正执行问候时，选中的内容可能发给你配置的模型。中英文规则仍可能漏掉某些表达或混淆相似计划，重要日程请保留日历提醒。

[完整设置和记忆管理](integrations/everos/README.md) · [如何复现](integrations/everos/demo/check-ins/) · [EP01 初版记录](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [原项目说明](https://github.com/cyfyifanchen/alma/blob/395ab873e0a037cddbe57c071395e7cd45655111/README.md) · [MIT 许可](LICENSE)
