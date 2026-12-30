# 差点写反的周报

[看新版配乐短片](https://cyfyifanchen.github.io/alma/film/) · [改一句记忆](https://cyfyifanchen.github.io/alma/weekly/#try) · [原始回答](https://cyfyifanchen.github.io/alma/weekly/#record) · [复现步骤](study/README.md)

基于 [@yetone 的 Alma](https://github.com/yetone/alma)，接入 [EverOS](https://github.com/EverMind-AI/EverOS)。这一组模拟回放展示上周定下的规则如何影响今天的主动问候。原版也会提醒核对，接入后的 Markdown 配置指出了已结算的 88 笔订单。完整配置在另一轮出现过计算错误。[本地核对示例](study/weekly-review/SKILL.md)按模拟订单逐笔计算，只识别示例中的两类明确偏好，未接入默认问候。

[《上周那句话》夏日放映](https://cyfyifanchen.github.io/alma/film/)会按屏幕选择画幅。点白色圆键，画面和[《十点零五的海风》](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1)一起播放，再点就能暂停或继续。右下角可全屏，点左下角曲名可展开 Suno 播放器。下载版保留海浪和列车声。

### 早期周报篇存档

[打开存档](https://cyfyifanchen.github.io/alma/weekly/#film) · [信息流 4:5](weekly.mp4) · [竖屏 9:16](weekly-9x16.mp4) · [字幕](weekly.zh.srt) · [封面](window.jpg) · [影片混音](When-Clouds-Part.flac)

两个存档都是 24 秒，使用 OpenAI Sound 制作的原创配乐《云开那一刻》和环境声。周报篇和[海边篇](https://cyfyifanchen.github.io/alma/zh/#reel)按各自画面单独混音。互动页无需账号，使用预录的记忆版本和模拟订单。没有向真实用户发送消息。

## 从一句话看见区别

在[周报篇](https://cyfyifanchen.github.io/alma/weekly/)里，点「改一句记忆」切换上周的口径。保持这周的 120 笔订单不动，选择「只算已结算」得到下降 12%，选择「待付款也算」得到增长 20%。删除记忆后，页面会要求确认口径。打开「模拟已交稿」后，建议就停了。

「原始对照」展示的是留存的模型回答，包括算错的那次。互动区用浏览器里的 [核算代码](tide/check.js) 重新读模拟明细。点「核对明细」可以查到那 32 笔待付款的订单。页面不会读取你的 Alma 数据。

存档播放器可以从四个片段开始，切换画幅会保留进度。原声需要手动打开。开启系统的减少动态效果偏好时，水光和花瓣默认静止。

```sh
node --test study/verify.test.cjs study/assets.test.cjs
```

## English

[Watch with Suno](https://cyfyifanchen.github.io/alma/film/en.html) · [Earlier film](https://cyfyifanchen.github.io/alma/weekly/#film) · [Read the English overview](../../../../README.en.md)

The earlier film and replay are in Chinese. Use the tabs to compare settled orders, all orders and an unspecified preference. The local example recalculates the numbers from a synthetic ledger. Model outputs and arithmetic checks are separate. OpenAI Sound supplied the earlier film’s music and ambience.

The [archived player](https://cyfyifanchen.github.io/alma/weekly/#film) plays the two film formats at the same point in time. Audio starts on demand. The optional effects respect reduced motion. The asset tests compare the bundled records and both CSVs with the original study, and compare the browser verifier with the CLI.
