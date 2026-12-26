# Re:Alma

## 中文

[15 秒故事](ReAlma-Story-zh-9x16.mp4) · [9:16 发布片](ReAlma-Film-zh-9x16.mp4) · [4:5 实录](ReAlma-Demo-zh-4x5.mp4) · [三格对比](compare-zh.jpg) · [封面](cover-zh.jpg) · [竖屏海报](wall-zh.jpg)

```text
我只说了声「早」。

换了个对话，Alma 还记得我上周把复盘改到了十一点。

我更喜欢的是后半段。十点零五分，我取消了复盘。傍晚再打开一个新对话，她没再提。

我给叶童的 Alma 接上了 EverOS，叫它 Re:Alma。片子里是十天模拟对话的一次回放，开了「只跟进待办」。

https://cyfyifanchen.github.io/alma/zh/
```

### 配操作实录

```text
同一句“早”，给同一个模型，两种结果。

原版 Alma 这次只带上了新对话。接上 EverOS，Re:Alma 还找到了复盘的新时间、我习惯的三列报表，以及手册里“只算已结算订单”的规定。

这是十天模拟对话的一次回放。中英文原始回复、调度记录和复现方法都放在了 GitHub 上。

https://github.com/cyfyifanchen/alma
```

## English

[15s story](ReAlma-Story-en-9x16.mp4) · [Film](ReAlma-Film-en-16x9.mp4) · [Vertical cut](ReAlma-Film-en-9x16.mp4) · [Recording](ReAlma-Demo-en-4x5.mp4) · [Three scenes](compare-en.jpg) · [Cover](cover-en.jpg)

```text
I added EverOS to yetone’s Alma. I call this fork Re:Alma.

New chat. I said “Morning.” She remembered I’d moved our review to 11.

Then I cancelled. With Plans only on, the next two checks in this replay skipped the model.

https://cyfyifanchen.github.io/alma/
```

### With the recording

```text
What did Alma see when I said “Morning”?

Original check-in → just the greeting.
Re:Alma → the new time, my three columns and the rule for counting payments.

One replay, same local model. See the synthetic inputs and both replies.

https://github.com/cyfyifanchen/alma
```

## Evidence

[Independent fork](https://github.com/cyfyifanchen/alma) · [Original Alma](https://github.com/yetone/alma) · [EverOS](https://github.com/EverMind-AI/EverOS) · [Test inputs and limitations](https://github.com/cyfyifanchen/alma/blob/alma-everos-ep05/integrations/everos/demo/check-ins/README.md#two-measurements)

Three generation requests became one in this fixture with **Plans only** enabled. Standard EverOS and the baseline each requested three. The scheduler recorded requests locally. It did not deliver notifications or measure spending.
