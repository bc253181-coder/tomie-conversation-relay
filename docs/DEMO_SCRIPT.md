# 3 分钟演示视频脚本 — Tomie: Arrogant & Dangerous Voice NPC (Track 2)

**总时长：03:00（精确到秒）**
**语言配置**：演示者旁白 + 电话对话全部用**英文**（贴合 Track 2 英文对话要求与国际评委）；镜头/操作提示为中文，方便你照着拍。
**核心记忆点**：① 电话一接通她**先开口**；② 傲慢危险、带冷笑/低语情绪声的英文人声；③ 打断她她会立刻停嘴反怼；④ 屏幕右侧实时 Obsession 迷恋值与 Mood 变化；⑤ 按 9 她撂下狠话主动挂断；⑥ 代码 MIT 开源。

---

## 一、开拍前 30 分钟准备清单（务必照做）

1. **Twilio 账号**：强烈建议使用**已充值升级（Paid）**的项目和号码。Trial 号码会在富江开口前先播放 Twilio 官方英文提示音，严重破坏恐怖氛围。
2. **隧道**：用固定域名的 ngrok（`ngrok http --domain=xxx.ngrok.app 3000`），避免演示中途换域名。`.env` 中 `PUBLIC_HOST` 与该域名一致，服务已重启。
3. **LLM**：使用低延迟模型 `gpt-4o-mini`（`.env` 里确认 `OPENAI_MODEL=gpt-4o-mini`）。开拍前自己先试打一通预热连接。
4. **通话收音（最稳方案）**：
   - 用一部**手机开免提**拨打 Twilio 号码，手机放在电脑麦克风旁 30cm 处。
   - OBS 音频源：麦克风（录手机免提外放的富江声音 + 你对着电话说的话）**加上**系统声音（可选背景音效）。开拍前录 5 秒回放确认富江声音清晰不破音。
   - 关闭手机的其他通知音，关闭音箱外放防止回声啸叫（不要用电脑外放电话声音）。
5. **OBS 画面布局（1920×1080）**：
   - 主画面（占 70%，左侧）：浏览器打开 `http://localhost:3000/`（Tomie 实时 HUD 面板，去掉鼠标光标或隐藏）。
   - 右上角小窗（画中画，占 30%）：手机拨号/通话界面俯拍（或手机实拍视频源），让评委亲眼看到**真实电话号码接通、通话计时开始、 keypad 按键、最后挂断**。
   - 终端窗口（备用切换源）：运行 `npm start` 的窗口，能看到实时 `[Event]` 日志。
6. **字幕**：后期给富江的话加上**红色斜体英文字幕**，给你的 caller 台词加白色字幕。LLM 现场回答是动态的，**按实际说的词上字幕**（下方剧本给的是预期台词示例，意思一致即可）。

---

## 二、逐秒分镜与台词

### 镜头 1｜00:00 – 00:18（18s）冷开场 Hook
- **画面**：黑场，白字打出 `"She is not an assistant. She is Tomie."`；0.8 秒黑屏后切入手机拨号画面（暂不接通）。随后切入 GitHub 仓库首页全屏（`https://github.com/bc253181-coder/tomie-conversation-relay`）。
- **音效**：低频心跳声一下，接一声干脆的电话按键音。
- **旁白（英文，冷静、带一点神秘感）**：
  > "Most voice AI assistants want to help you. Ours wants to own you. This is Tomie — an arrogant, dangerous English-speaking voice NPC built on Twilio Conversation Relay. Everything you're about to see is open source on GitHub."

---

### 镜头 2｜00:18 – 00:40（22s）架构 20 秒讲清楚
- **画面**：展示 README 的 ASCII 架构图（或现场用 PPT 极简流程图：Phone → Twilio Conversation Relay → WebSocket → LLM → back to TTS，上面高亮 `welcomeGreeting` 标签）。
- **旁白**：
  > "The pipeline is Twilio Conversation Relay. Deepgram handles speech-to-text, ElevenLabs v4 handles the voice, and my Node.js WebSocket server streams LLM tokens straight back. No raw audio plumbing. And Tomie's first line is delivered natively through Twilio's welcomeGreeting — so the moment the call connects, before the LLM even runs, she speaks first."

---

### 镜头 3｜00:40 – 01:00（20s）开源代码快切（证明不是 PPT 项目）
- **画面**：VS Code 快切 3 个位置（每段停留约 5 秒，放大字体到 20pt）：
  1. `src/twiml.js` 中的 `welcomeGreeting` 与 `interruptible="any"` 行（鼠标高亮）。
  2. `src/persona.js` 的 `TOMIE_SYSTEM_PROMPT`（高亮 "arrogant... dangerous" 与 HARD SAFETY BOUNDARIES 两行）。
  3. 终端运行 `npm test` 全绿通过的 4 个 ✔ 画面（可提前跑好停在终端上，或现场切 2 倍速）。
- **旁白**：
  > "The code is clean and MIT licensed. A custom persona prompt gives her velvet-over-steel dialogue with expressive ElevenLabs audio tags — plus hard safety guardrails. An automated test suite simulates the whole call over WebSockets. Now let's call her."

---

### 镜头 4｜01:00 – 01:26（26s）实战桥段 1：接通她先说话 + 谄媚让 Obsession 上涨
- **画面**：OBS 切回「左侧 HUD 大屏 + 右上角手机通话画中画」。手机按下拨号键。
- **动作与预期对话**：
  - **01:04** 电话接通，计时器跳动，`TOMIE` 面板从 `WAITING FOR CALL` 变成红色闪烁的 `LIVE — ON THE LINE`，**不等你说任何话，她直接开口**（你的嘴保持闭紧！）：
    - 🔊 **Tomie（welcomeGreeting，预期）**："[soft chuckle] Don't look so surprised. You called me... or maybe I let you think you did. Either way, you're mine for the next few minutes. Speak."
  - **01:16** **你（对手机说英文，语气讨好）**：
    - 🗣️ **Caller**: "I'm sorry I'm late, Tomie. You sound... actually, you sound beautiful."
  - **01:20** Tomie 冷笑回应（预期风格）：
    - 🔊 **Tomie（预期）**："[chuckles] Flattery. How predictable... and yet, keep going."
  - **01:25** 画面细节特写：**HUD 左侧 Obsession Index 从 38 跳升，Mood 徽章变成 `amused`**。旁白点出技术点。
- **旁白（短插一句，01:24 左右）**：
  > "Zero delay on the greeting — and notice her Obsession Index reacting live to flattery."

---

### 镜头 5｜01:26 – 01:56（30s）实战桥段 2：嫉妒与危险 + 打断她（Barge-in）
- **画面**：保持 HUD + 手机画中画。
- **动作与预期对话**：
  - **01:27** **你（挑衅、冷淡）**：
    - 🗣️ **Caller**: "Honestly you're kind of boring. I'm going to hang up and call another girl."
  - **01:31** Tomie 立刻冷下来（Mood 徽章跳为 **`jealous`** 或 **`offended`**，Obsession 上涨，声音压低/带 `[whispering]` 或冷笑）：
    - 🔊 **Tomie（预期风格）**："[whispering] Another girl? ...How disappointing. We were having such a lovely time pretending you were in control."
  - **01:41** **故意打断她（Barge-in 测试）**：趁她还在说，你直接插话盖过她——
    - 🗣️ **Caller（打断，急促）**："Stop. Stop talking. I don't belong to you, Tomie."
  - **观察点（旁白点出）**：她说了一半**立刻闭嘴**（`interruptible="any"` + 服务端 AbortController），然后接住你的新话反怼：
    - 🔊 **Tomie（预期风格）**："[laughs softly] You don't belong to me? ...Keep telling yourself that. Your hand is still holding the phone, darling."
  - **01:54 旁白**：
    > "Interrupt her mid-sentence and she stops on a dime — then bites back. Her mood and prompts shift together in real time."

---

### 镜头 6｜01:56 – 02:18（22s）实战桥段 3：键盘互动 — 按 1 挑衅，按 9 让她主动挂断
- **画面**：手机画中画展示**点亮屏幕、按电话键盘**的动作（手机保持在通话键盘界面；HUD 上同步弹出 `KEYPAD: 1` 与 `KEYPAD: 9`）。
- **动作与预期对话**：
  - **01:57** 你在手机键盘上**按 `1`**（无需说话）。
    - 🔊 **Tomie（预期风格）**：被无视/被按键试探，傲娇回怼一句（约 4–5 秒）。
  - **02:06** 你在手机键盘上**按 `9`**。
    - 🔊 **Tomie（固定告别词，100% 可控）**："You're hanging up on me? ...Fine. Keep my number. You'll call back. They always do."
  - **02:13** 她说完**自动挂断电话**（画面右上角手机通话界面跳回拨号结束页，HUD 状态变为 `CALL ENDED`）。
  - **旁白（02:13 收尾一句）**：
    > "No awkward menus. Even hanging up with her is in character."

---

### 镜头 7｜02:18 – 02:40（22s）工程亮点回顾（评委打分点）
- **画面**：终端实时事件日志（`mood=jealous, obsession=...`）+ 测试通过画面 + 代码中 `one-token lookahead` 片段。可以用大字卡片打出 4 个关键词：`Speaks First` · `Real-time Barge-in` · `Mood & Obsession State` · `End-to-End Tests`。
- **旁白**：
  > "Under the hood: token-by-token streaming with a one-token lookahead keeps latency low while ending every turn cleanly. Interruptions abort the LLM stream and align her memory with what you actually heard. It runs offline in mock mode with zero API keys, and automated tests pass out of the box."

---

### 镜头 8｜02:40 – 03:00（20s）收尾 CTA + 角色彩蛋
- **画面**：全屏 GitHub 仓库地址大字 + 二维码（二维码生成工具指向仓库 URL，提前生成放进幻灯片）+ `MIT License · Track 2 Voice NPC`。
- **旁白**：
  > "The full source code, prompts, and OBS overlay are open source on GitHub right now. Link below. Just don't blame me if she starts calling you back."
- **最后一帧（02:54–03:00）**：黑底血红色衬线字：
  `TOMIE — "You will call back. They always do."`
  （配一声很轻的 `[soft chuckle]` 音效或静音淡出，定格到 3:00 结束。）

---

## 三、应急预案（现场拍摄出问题怎么救）

| 情况 | 处理 |
|---|---|
| LLM 某句回答偏离剧本 | **不用重拍！**只要性格傲慢危险、意思接得上就用，把字幕改成实际说的内容；只有关键桥段（打招呼、打断、按 9 挂断）是确定性逻辑，不会跑。 |
| 按 1 后她回复太长占时间 | 直接在她说话中途按 `9`，`sayFarewellAndEnd` 会立刻打断当前 LLM 流并播放固定告别语挂断（正好还能当"打断"彩蛋！）。 |
| 免提回声导致富江被自己的声音误打断 | 把 `src/twiml.js` 的 `interruptSensitivity` 从 `medium` 改成 `low` 重启；手机音量调小一格，离麦克风远 10cm。 |
| ngrok / 网络突然断开 | 用 `LLM_PROVIDER=mock` 本地兜底（无需外网 LLM），或直接切预录好的镜头 4–6 备用素材——**正式录屏前先完整录通一遍留底作为备份**。 |
| 演示超时风险 | 优先压缩镜头 2（22s→15s）和镜头 7（22s→14s），**绝不砍镜头 4（先开口）和镜头 6（挂断闭环）**。 |

---

## 四、后期制作小贴士

- **调色/字幕**：整体暗色调 + 酒红点缀，贴合 Tomie 的哥特危险气质。她的台词字幕用酒红斜体 Georgia 字体，放在画面下方居中偏左。
- **BGM**：全程垫一层极低音量（-28dB 左右）的暗黑氛围 drone 音，通话段落把 BGM 再压低 6dB，突出她声音的细节和呼吸感。
- **音效**：开场拨号"嘟—"声、每次 Mood 跳变时给一个极轻的弦乐重音（sting），能让评委对 Obsession 数值变化印象更深。
