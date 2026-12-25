# Alma × EverOS 主动记忆实验版

基于 Alma 0.4.3052（395ab873e0a037cddbe57c071395e7cd45655111），使用 [EverOS 1.8.0](https://github.com/EverMind-AI/EverOS/tree/d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b) 的 Python MarkdownEpisodeStore 与 EpisodeReader。内部存储接口可能随版本改变，请按下方提交复现。

## 核心对比

12 月 15 日，用户提过“做增长复盘时我习惯把首次访问、注册和付费分开”，又约定 12 月 25 日上午十一点复盘。十天后，新的主对话里只有“早，我们开始吧”。

| 12 月 25 日 09:30 的输入 | 从旧对话带入的原文 | 本轮筛选结果 |
| --- | ---: | --- |
| 原版 Alma | 0 | 当前问候快照只有新对话 |
| 只加主动性规则 | 0 | 找不到旧对话中的约定 |
| 主动性规则 + EverOS | 2 | 第 9 行是今天的约定，第 5 行是相关偏好 |

此时可以提议“11 点要做增长复盘。要我把首次访问、注册、付费拆成三列吗？”这句话是设计示例，未调用模型。原版还可以通过其他渠道检索记忆，本试验仅对比主问候任务的快照和附加提示。

## 复现和开启

macOS 或 Linux，准备 Git、Node.js、pnpm 10.14.0 和 uv。以下命令从已打补丁的 Alma 源码根目录运行。完整源码包已经包含补丁。使用独立补丁时，在原始基线应用 Alma-EverOS.patch 即可，不需叠加上一版。

```bash
git clone https://github.com/EverMind-AI/EverOS.git ../EverOS-1.8
git -C ../EverOS-1.8 checkout d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b
export EVEROS_SOURCE="$(cd ../EverOS-1.8 && pwd)"
export ALMA_EVEROS_OWNER=personal01
pnpm install --frozen-lockfile
integrations/everos/run.sh test
pnpm build:server
```

测试使用临时目录、合成会话、真实 EverOS 存储。其中故意模拟一次 Python 路径不存在，出现一次 unavailable 提示符合预期。启用前，请先按 Alma 本身的运行要求准备原生依赖。启动本地服务的示例命令如下。

```bash
integrations/everos/run.sh pnpm serve
```

脚本只给子进程设置环境变量。也可在已有 Alma 启动配置中设置 ALMA_EVEROS_PYTHON 和 ALMA_EVEROS_BRIDGE 的绝对路径，以及 ALMA_EVEROS_OWNER。每个用户使用独立稳定的标识符，限英文字母、数字、短横线和下划线，不要共用。去掉这些变量并重启即可关闭跨会话桥接。只有默认个人问候会使用桥接，需要主对话、工作区和已启用的记忆、自动整理、自动召回与主动问候。自定义问候、外发任务、隐身会话均跳过桥接。

## 执行路径与边界

1. Go 与 Node 调度都进入 preparePersonalSession。仅在默认问候运行时同步。不会额外创建定时器。旧主对话必须在切换前至少运行过一次启用桥接的问候，才有机会写入记录。不会批量导入全部历史聊天。
2. 读取最近 400 条活动分支消息，匹配计划、后续变更、承诺和已发问候。短文本经过 Alma 的凭证脱敏，跳过含换行、链接、代码围栏、脱敏标志或超过 500 字符的条目。普通文本也可能包含个人信息。
3. Python 在专用目录中使用 EverOS 读写可读 Markdown。按用户标识和工作区分区，用消息 ID 去重，同一分区以 SQLite 写锁串行化。没有另起 HTTP 服务，不调用云端提取模型、向量检索或 EverOS 全局索引。它不会搜索其他应用的 EverOS 数据。
4. 最近 30 天的历史最多取 60 条核验。源线程仍在同一工作区、非隐身、原消息仍在活动分支、时间和脱敏文本一致才采纳。语义判断采用中英文词语和日期规则，存在漏匹配或同名事项误判。相对日期基于原始发送时间和服务端时区。跨时区或精确定时请继续用原有日历和提醒。
5. 优先今天和明天，最多复核三条线索以及一条相关偏好。只有偏好时不会主动提问。提示模型核对改期、完成、取消、拒绝和以前的问候，至多建议一件事。问候是否真正发送仍由模型和原投递流程决定。桥接出错或超时（6.5 秒）会回到当前对话筛选。
6. 本地明文路径为 Alma 用户数据目录下的 everos-personal/<分区>/alma/personal/users/owner/episodes。原消息删除后不再通过来源核验，旧副本可能保留到后续同步时超过 30 天。停用不会自动清除磁盘文件。立即清理时先关闭服务，核对并移除对应分区。Alma 的独立会话快照仍执行原保留策略。被选中的文本会进入快照，配置的问候模型可读取它。

## 验证记录

- 原版、仅规则版和 EverOS 版各运行十组相同双会话数据。模拟数据库和时间，运行实际问候准备函数、文件快照、Python 进程与 EverOS 持久化。独立证据 JSON 中 baseline、local、alma 分别对应三组，a、b 对应先后会话，files 为实际 Markdown。临时文件路径已替换。没有触发真实账号的投递或模型调用。
- 21 个测试文件共 313 项通过，另有 2 项 Python 测试验证并发去重、更新、过期和清理。服务端及工作线程构建成功。
- 原始版与修改版全仓 TypeScript 诊断一致（382 个错误）。本次涉及的 server.ts 文件已有 1,068 个 ESLint 错误，前后诊断逐字一致；其余改动的 TypeScript 文件通过 ESLint。
