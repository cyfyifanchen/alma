# Re:Alma

## 中文 · 海边的一天

[15 秒故事](ReAlma-Story-zh-9x16.mp4) · [9:16 发布片](ReAlma-Film-zh-9x16.mp4) · [4:5 实录](ReAlma-Demo-zh-4x5.mp4) · [三格对比](compare-zh.jpg) · [封面](cover-zh.jpg) · [竖屏海报](wall-zh.jpg)

```text
基于 @yetone 的 Alma，我接了 EverOS，做了个独立版本 Re:Alma。

换个对话，我只说了声「早」。她记得复盘改到上午 11 点了。

10:05，我取消了复盘。打开「只跟进待办」，这次模拟回放里，午后和傍晚都跳过了生成。

https://cyfyifanchen.github.io/alma/zh/
```

### 配操作实录

```text
基于 @yetone 的 Alma，我接入了 EverOS。

新对话里只说一声「早」，她能想起多少？

这次模拟里，原版问候只带上了这一句。增强版还带回了上周的改期、报表分三列的习惯，以及我导入的手册里那条「只算已结算订单」。

https://cyfyifanchen.github.io/alma/zh/#compare
```

## English

[15s story](ReAlma-Story-en-9x16.mp4) · [Film](ReAlma-Film-en-16x9.mp4) · [Vertical cut](ReAlma-Film-en-9x16.mp4) · [Recording](ReAlma-Demo-en-4x5.mp4) · [Three scenes](compare-en.jpg) · [Cover](cover-en.jpg)

```text
I built Re:Alma on @yetone’s Alma and added EverOS.

In a new chat I said “Morning.” She remembered I’d moved the review to 11.

I cancelled at 10:05. With Plans only on, both later checks skipped generation in this replay.

https://cyfyifanchen.github.io/alma/
```

### With the recording

```text
I added EverOS to @yetone’s Alma.

New chat. “Morning.”

The original check-in saw just the greeting. My fork also found the new time, my three columns and a rule from the handbook I’d added.

One synthetic replay, same model.

https://cyfyifanchen.github.io/alma/#compare
```

## Evidence

[Independent fork](https://github.com/cyfyifanchen/alma) · [@yetone’s Alma](https://github.com/yetone/alma) · [EverOS](https://github.com/EverMind-AI/EverOS) · [Test inputs and limitations](https://github.com/cyfyifanchen/alma/blob/alma-everos-ep05/integrations/everos/demo/check-ins/README.md#two-measurements)

Three generation requests became one in this fixture with **Plans only** enabled. Standard EverOS and the baseline each requested three. The scheduler recorded requests locally. It did not deliver notifications or measure spending.
