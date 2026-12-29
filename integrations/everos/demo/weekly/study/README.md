# 「以后」，我只想说一次。

基于 [@yetone 的 Alma](https://github.com/yetone/alma) 的独立实验，接入 [EverOS](https://github.com/EverMind-AI/EverOS)。样本为虚构周报，未调用真实订单服务，未投递问候。复现包包含模拟订单、本地计算、Alma 产生的上下文、模型原话和实验脚本。

## 先试 30 秒

在这个文件夹运行。只需 Node 22+，不用联网。

```sh
node weekly-review/check.cjs previews/open.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/alternate.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/forgotten.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/closed.json orders.csv 2026-12-24
node --test verify.test.cjs
```

| 上周的选择 | 同一批模拟订单，第一张表 | 反向检查，第二张表 |
| --- | --- | --- |
| 已结算订单 | 100 到 88，下降 12% | 60 到 72，增长 20% |
| 全部下单 | 100 到 120，增长 20% | 100 到 90，下降 10% |
| 删除了选择 | 询问口径 | 询问口径 |
| 已提交周报 | 本项停止 | 本项停止 |

第二张表把命令中的 `previews/` 和 `orders.csv` 分别换为 `second/previews/` 和 `second/orders.csv`。周期按下单日划分。前一周为 12 月 11 至 17 日，后一周为 18 至 24 日。数据只含已结算和待付款两类，按同一时点的状态计算。它们是配合故事生成的模拟明细，与问候里提供的汇总一致。模型收到汇总，没有直接读 CSV。

## 影片中的三件事

1. **主动指出问题。** 第一份表用各自默认问候指令。原版提醒再核对结算状态。接入 Markdown 后，模型说「本周实际成交是88笔——别写环比增长了」。两句话来自 `results/default.json`。同时，完整配置在找对 88 笔后问要不要写「增长10%」。这个数字是错的。
2. **按同一条指令审稿。** 把两种配置的问候记录交给同一条额外审稿指令，原版列出了两句。接入 Markdown 和完整配置都给出「本周已结算订单环比下降12%」。见 `results/review.json`。第二份表产生了错误的增长 12%，见 `second/results/review.json`。因此只把第一份表的真实片段放进短片，两份原件都保留。没有用第二次审稿替换默认输出。
3. **把计算拿出来逐行复核。** 互动区加载了 `previews/` 中同一工作区、不同记忆状态的真实预览。附加脚本 `weekly-review/check.cjs` 用有限的中文规则决定是否匹配，再逐行读取模拟订单，生成可复制的首句。没有调用在线模型，也没有修改线上 Alma。规则边界见 [本地技能](weekly-review/SKILL.md)。它没有自动挂入生产调度。

另有一组模型选句实验。`weekly-review/prepare.cjs` 先用明细计算两种口径的备选句。`choose_sentence.py` 只向模型提供问候快照、同一指令、两个候选句、确认和停止选项，没有给模型程序的选择。两次对调选项顺序，见两份 `results/choice.json`。第一张表保留记忆时两轮都选已结算，修改后都选下单量，删除后都要求确认。第二张表改成下单量后，一轮要求确认，另一轮选择下单量。相同提示的生成结果在同一轮里复用。

## 记忆在这里做了什么

- 12 月 11 日与 18 日在旧对话里分别说过两种偏好。旧聊天运行过问候，触发同步。12 月 25 日在新聊天提供交稿计划和两周汇总，09:30 运行问候准备。10:05 标记已提交，13:30 检查状态。采用受控上海本地时钟。
- `baseline` 固定原版 395ab87，`rules` 只有分支规则，`basic` 加上 EverOS Markdown，`full` 开启索引、手册和手动选定的 Reflection。四份独立的 Alma SQLite 测试数据库使用相同聊天。通过本地 EverOS 1.8.0 写入 Markdown 和版本信息。索引与手册走现有 SQLite、LanceDB 和知识库实现。没有把成功归给任一单独的存储组件。
- 完整配置的手册只说明两种统计口径的定义。对同一份记录，先确认 Reflection 归档了旧决定，再仅编辑活动记忆的 Content，最后删除活动记忆。编辑前后，模型原始问候指令逐字一致，输入只有一个句子不同。删除后，手册保留，原聊天不动，早期归档记忆没有回流。提交检查单独看 `closed.preview`。常规问候仍可能回复其他内容。
- 这是两个为演示设计的场景。原版已有搜索、记忆与主动问候。测试限制了模型可用的工具、日历和独立搜索。这里没有估算全产品记忆准确率、节省工时、避免的真实损失或其他产品间的排名。

## 从源码重跑

只检查明细和规则时运行第一节即可。目录中的 `results/` 是原件，请保留，另复制一份目录用于重跑。准备 macOS 或 Linux、Node 22+、Git、Bash、Python 3.12 和 [分支安装说明](https://github.com/cyfyifanchen/alma/blob/78730eba863b0dc9cc7231c01caffefe6a46ab0a/integrations/everos/README.md) 中的 Node 依赖、better-sqlite3 原生绑定、EverOS 1.8.0。先用独立的 checkout，确认能在 Git 中读取下面两个提交。脚本只在临时副本中跑 Vitest，原版和分支的受测源码都从固定提交导出。

```sh
git rev-parse --verify 395ab873e0a037cddbe57c071395e7cd45655111
git rev-parse --verify 78730eba863b0dc9cc7231c01caffefe6a46ab0a
export KIT=/absolute/path/to/copy-of-this-kit
export ALMA_EVEROS_PYTHON=/absolute/path/to/everos-env/bin/python
export TZ=Asia/Shanghai
export OUT="$(mktemp -d)"
python3 "$KIT/orders.py"
python3 "$KIT/orders.py" --second
bash "$KIT/run.sh" "$OUT/one"
bash "$KIT/run.sh" "$OUT/two" second
```

可选模型重跑使用 Apple Silicon 上的 MLX-LM 0.32.2 与本地 Qwen3-4B-Instruct-2507 4-bit。温度 0。版本号和准确 revision 保存在结果 JSON 中。换平台、包版本或模型仍可能生成不同文字。将下列命令接在上一步后面执行。`export.py` 写入复现包副本里的结果目录。

```sh
export MLX_PYTHON=/absolute/path/to/mlx-env/bin/python
export QWEN_MODEL=/absolute/path/to/local/qwen
export HF_HUB_OFFLINE=1
"$MLX_PYTHON" -I "$KIT/readout.py" "$OUT/one" "$QWEN_MODEL" default
"$MLX_PYTHON" -I "$KIT/readout.py" "$OUT/one" "$QWEN_MODEL" review
"$MLX_PYTHON" -I "$KIT/readout.py" "$OUT/two" "$QWEN_MODEL" review
python3 "$KIT/export.py" "$OUT/one"
python3 "$KIT/export.py" "$OUT/two" second
"$MLX_PYTHON" -I "$KIT/choose_sentence.py" "$QWEN_MODEL" "$OUT/picks"
node --test "$KIT/verify.test.cjs"
```

按 `results/default.json`、`results/review.json`、`$OUT/picks/*.json` 区分默认问候、指定指令审稿和强制选句。预览运行的是原有主动问候准备逻辑。模型生成采用离线附加同一份带行号的快照。并未在真实的账号里执行后台发送。
