# Alma × EverOS

[English](README.md) · **[直接体验中文版](https://cyfyifanchen.github.io/alma/zh/)** · [看 30 秒录屏](https://cyfyifanchen.github.io/alma/zh/#film) · [本地运行](#本地运行)

换了个新对话，我只说了一个字，**“早。”** 上午 9 点半，Alma 还记得复盘改到了 11 点，知道我习惯把访问、注册和付费分成三列，还从手册里找到了“只统计已结算订单”这条规则。

10:05，我取消了复盘。**接下来两次定时检查，Alma 连模型都没问。** 中间又换了一次对话，取消依然有效。

[![Alma × EverOS 中文交互实录。09:30 找回改期、报表偏好和指标手册。复盘取消后，13:30 和 17:30 的模型生成请求都为零。](integrations/everos/demo/check-ins/demo-zh.gif)](https://cyfyifanchen.github.io/alma/zh/)

[横版录屏](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep02/Alma-EverOS-EP02-zh-16x9.mp4) · [竖版录屏](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep02/Alma-EverOS-EP02-zh-4x5.mp4) · [桌面截图和原始记录](integrations/everos/demo/check-ins/) · [离线体验和素材包](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep02)

这是基于[叶童的 Alma](https://github.com/yetone/alma) 开发的独立分支，接入了 [EverOS](https://github.com/EverMind-AI/EverOS)。原版已经有记忆、搜索和主动问候。我改了三个地方，**换对话以后能找回什么、开口之前能不能看依据、事情取消后还要不要调用模型**。

上面是用模拟对话跑出的可复现实例。没有向真实用户发消息。

## 同一句“早”，两份上下文

把相同的十天对话分别写进四份独立的 Alma SQLite 数据库。到了 09:30，让同一个本地模型 Qwen3-4B 读取各自准备好的问候上下文。以下是中文测试中的两份原始输出。

**[原版 Alma · 395ab87](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111)** 在这次默认问候里只读到新对话的“早。”

> 早！今天有件事要确认一下——你之前说想和我同步下项目进度，我看到你昨天发了“需要整理一下需求文档”，还没来得及跟进。要不要现在开个短会，咱们把重点列出来？

**Alma × EverOS** 还读到了改期消息、三列偏好和《指标手册》的相关段落。

> 增长复盘今天上午11点，记得把“付费”列只包含已结算订单，按你之前说的三列结构来。要我先搭个草稿吗？

第一段里的“需求文档”没有记录支持。[英文测试](README.md#before-and-after)中，原版输出了静默标记。这个差别很重要，单次回答会随语言和模型变化。这里对比的是默认定时问候准备的上下文，模型没有使用工具、日历或额外搜索。

[保存一图对比](integrations/everos/demo/check-ins/compare-zh.png) · [查看中文四组输入和原始输出](integrations/everos/demo/check-ins/readout-zh.json) · [查看英文记录](integrations/everos/demo/check-ins/readout-en.json)

## 取消之后还要问模型吗？

用户没收到消息，模型也可能已经被调用了。我加了一个默认关闭的开关 **「只跟进待办」**。打开后，默认个人问候会先判断是否还有值得跟进的计划。

| 模式 | 09:30 换对话 | 13:30 取消后 | 17:30 再换对话 | 生成请求合计 |
| --- | ---: | ---: | ---: | ---: |
| 原版 Alma | 1 | 1 | 1 | 3 |
| EverOS 常规模式 | 1 | 1 | 1 | 3 |
| **EverOS 只跟进待办** | **1** | **0** | **0** | **1** |

这组测试单独运行了 [Alma 调度器](integrations/everos/replay/dispatch.ts.in)，在本地测试连接上统计 `generate_response` 事件，没有调用付费模型。表格记录的是这个场景的生成请求数，不能据此推算日常费用或通知量。[查看中英文计数原件](desktop-native/internal/checkins/samples/)

## 新增的桌面界面

打开 **「设置 → 主动问候」**，可以选两种方式。

- **体验示例** 可以切换上面三个时刻，查看每次选中了哪些记忆，以及哪次被跳过。这个页面只读取示例，无需登录或配置模型。
- **我的对话 → 立即预览** 可以查看自己下一次默认问候可能用到的计划、偏好和手册片段。页面会注明检索范围，预览一分钟后清除。它会同步已启用的本地记忆，不调用模型，也不发送消息。

[![Alma 原生桌面设置页中的只跟进待办开关和问候前预览，使用测试记录作为输入](integrations/everos/demo/check-ins/zh-preview.png)](integrations/everos/demo/check-ins/zh-preview.png)

[09:30 查看依据](integrations/everos/demo/check-ins/zh-open.png) · [13:30 取消后](integrations/everos/demo/check-ins/zh-cancel.png) · [17:30 再换对话](integrations/everos/demo/check-ins/zh-restart.png)

## EverOS 在这里做了什么

| 改动 | 实际用途 |
| --- | --- |
| [Markdown 增删查改](integrations/everos/README.md#edit-memory-and-documents) | 用命令行添加、搜索、修改或删除记忆，也可编辑 Markdown 的 Content 段落。更正记忆时保留原始聊天。 |
| [Markdown、SQLite 和 LanceDB](integrations/everos/bridge.py) | Markdown 保存人能读懂的内容，SQLite 记录来源、版本和删除状态，LanceDB 参与本地词汇检索。 |
| [Reflection](integrations/everos/reflection.py) | 手动选中同一件事的多个版本，保留最新表述，归档旧版本。示例中前一天的旧时间因此退出检索。 |
| [工作区知识库](integrations/everos/runtime.py) | 导入 Markdown 手册，按相关标题和章节提供依据。单独一篇文档不会触发主动问候。 |
| [主动跟进](electron/personal/checkInMemory.ts) | 结合原始消息时间判断优先级，识别改期、完成、取消、不再提醒和上次未回复等情况。可以选择在没有合适计划时跳过生成。 |

## 本地运行

想先看效果，可以直接[打开示例](https://cyfyifanchen.github.io/alma/zh/)。网页和桌面设置页共用[同一份 Go 组件](desktop-native/internal/checkins/view.go)，只读取公开的测试记录。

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
