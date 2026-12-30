# 上周那句话

[播放配乐版 · 24 秒](https://cyfyifanchen.github.io/alma/film/) · [English screening](https://cyfyifanchen.github.io/alma/film/en.html) · [改一句记忆](https://cyfyifanchen.github.io/alma/weekly/#try) · [下载成片和字幕](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep07)

[![海边车站的翻牌上，下单量上涨 20%，已结算订单下降 12%。](poster-16x9.jpg)](https://cyfyifanchen.github.io/alma/film/)

基于 [@yetone 的 Alma](https://github.com/yetone/alma)，我接入了 [EverOS](https://github.com/EverMind-AI/EverOS)，做了这个独立版本 Re:Alma。上周我只说了一遍「待付款别算」。这周换了对话，我想知道交稿前的那次主动问候还能不能用上这句话。

## 听配乐看短片

在[放映页](https://cyfyifanchen.github.io/alma/film/)点画面下方的白色播放键，短片和音乐一起开始。再点一次暂停，再点一次继续。[《十点零五的海风》](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1) 是用 Suno v6.1 Preview 生成的 A 版，由 Suno 在线播放。画面长 24 秒，音乐约 25 秒，最后一秒留给海边的夜景。

点「分镜预览」里的章节可以停在那一帧看细节，下一次播放会从片头开始。切换横竖画幅会保留当前位置。

网页通过 Suno 播放器获得焦点来判断点击，读不到原曲的播放进度。网络缓冲，点歌曲卡片或拖动原曲进度条都可能让声画错位。点「重置」再播放即可从头对齐。为防止原曲循环，页面会在累计播放约 25 秒后重置配乐，暂停时间不计入。若无法访问 Suno，可以直接看下方的 MP4。

仓库和下载包里都没有这首歌的音频文件，代码许可不涵盖歌曲。个人非商业分享可参考 [Suno 的使用说明](https://help.suno.com/en/articles/9601601)。

## 跟着短片试一次

| 时间 | 你可以做什么 |
| --- | --- |
| 00:00 | 看同一批模拟订单。下单量从 100 到 120，已结算从 100 到 88。两个数字都算得通，周报写哪个？ |
| 00:03 | 按[源码版安装说明](../../../../README.md#本地运行)配置依赖和隔离目录。运行最后一行启动命令前，先在同一终端设置 `export ALMA_EVEROS_INDEX=0`，使用片中的 Markdown 模式。 |
| 00:06 | 选好模型和个人主对话，开启记忆和主动问候，启用自动检索和自动总结。对 Alma 说「以后只算已结算的订单，待付款别算。」 |
| 00:09 | 在原对话打开「设置 → 主动问候 → 我的对话」，点「立即预览」。它会同步启用的本地记忆，不会调用模型或发送问候。 |
| 00:12 | 保留默认提示词，在同一用户和工作区开新对话。提供草稿，汇总和截止时间。示例里十点交稿，九点半的问候用到了[上周保存的偏好](../weekly/study/previews/basic.json)。 |
| 00:16 | 用下面的本地程序从[模拟明细](../weekly/study/orders.csv)复算，试试改掉或删掉口径后有什么变化。 |

[查看原生设置页截图](memory.png) · [打开完整实验](../weekly/study/README.md) · [记忆管理与完整索引](../../README.md#edit-memory-and-documents)

## 复算周报

这是同一模型，同一份模拟汇总和草稿的两个默认问候节选。原版 Alma 本来就有记忆，搜索和主动问候。这个实验比较的是这次问候拿到了哪些上下文。

| 本地 Qwen3-4B | [回放中的原话](../weekly/study/results/default.json) |
| --- | --- |
| 原版 Alma `baseline.open` | 待付款32笔，记得今天上午10点提交周报前再核对下结算状态，别漏了。 |
| 加上 EverOS Markdown `basic.open` | 你今天上午10点要交增长周报，记得改用已结算订单数据，本周实际成交是88笔——别写环比增长了… |

问候拿到的是汇总。**模型说出了 88 笔，下降 12% 由单独的程序复算。** 两周按下单日划分，分别是 12 月 11 日到 17 日和 18 日到 24 日。120 笔减去 32 笔待付款，还剩 88 笔。上周结算了 100 笔，所以本周少了 12%。

用 Node.js 22 或更新版本，从仓库根目录运行，无需账号和模型。

```sh
cd integrations/everos/demo/weekly/study
node weekly-review/check.cjs previews/basic.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/alternate.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/forgotten.json orders.csv 2026-12-24
node weekly-review/check.cjs previews/closed.json orders.csv 2026-12-24
node --test verify.test.cjs assets.test.cjs ../../film/film.test.cjs
```

安装仓库开发依赖后，还可以在当前目录运行 `node --test ../../film/soundtrack.test.cjs`，离线检查播放，长时间暂停，继续，分镜预览，重置，重播和加载失败时的处理。

第一条复算已结算订单，结果是 −12%。第二条使用包含待付款的新规则，结果是 +20%。第三条删除选择后返回 `confirm`，第四条在周报已交时返回 `skip`。这些检查由示例程序执行，没有接管默认问候。影片使用模拟数据和离线回放，没有向任何人发送消息。不同模型和配置可能得出不同结论，完整配置在另一次回放里也曾算错百分比。

## 成片

| 用途 | 视频 | 静帧 |
| --- | --- | --- |
| 手机信息流 | [1080 × 1350 · 4:5](ReAlma-X-4x5.mp4) | [封面](poster-4x5.jpg) |
| 桌面和投屏 | [1920 × 1080 · 16:9](ReAlma-16x9.mp4) | [封面](poster-16x9.jpg) |

两版都是 24 秒，30 fps，H.264 和 AAC 立体声。画面自带中文，MP4 音轨只有海浪，翻牌，打票和列车等音效。两版共用[中文 SRT](ReAlma.zh-CN.srt) 和 [English SRT](ReAlma.en.srt)。在本目录运行 `python3 -m http.server 8000 --bind 127.0.0.1` 即可从本机预览播放页。[校验文件](SHA256SUMS) 可用 `shasum -a 256 -c SHA256SUMS` 检查。

沿用 Re:Alma 海岸插画。界面来自 Alma 原生 MyGo 设置页，加载了上述模拟记录。镜头移动，指针，车票，站牌和数字动画是后期制作。音效由 OpenAI Sound 生成并剪辑。页面使用本地字体，[许可文件](fonts.txt) 随页面一同提供。

## English

Press the white play button below the film to watch with [Sea Breeze at 10:05](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1), take A. Use the same button to pause or resume. The MP4 downloads contain ambient sound and effects only. The music streams from Suno and is outside the code license.

The page follows focus changes in the Suno player and cannot read its playback position. If buffering, clicking the song card or scrubbing the track puts them out of sync, press **Reset** and play again. The player resets after about 25 seconds of playback, excluding pauses. Selecting a chapter shows a still. The next play starts from the beginning.

[Watch with English subtitles](https://cyfyifanchen.github.io/alma/film/en.html) or [follow the setup guide](../../README.md#run-the-fork). Run `export ALMA_EVEROS_INDEX=0` before the final launcher command to use the Markdown-only configuration. Enable memory, automatic retrieval, summaries and personal check-ins. Save your rule, then open **Settings → Check-ins → My chat → Preview now** before switching chats.

These are excerpts from a local Qwen3-4B replay with synthetic data. Both versions use Alma’s existing check-in. The original flags 32 unpaid orders. With the saved rule, the model also calls out 88 sales. A separate local checker computes the 12% decline. The example sends no messages and does not establish a general memory ranking.
