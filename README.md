# Tomie · Voice NPC on Twilio Conversation Relay

> *"You called me... or maybe I let you think you did. Either way, you're mine for the next few minutes. Speak."*

An **English-speaking, arrogant, dangerous horror voice NPC** built on **Twilio Conversation Relay** for **Track 2 (Voice NPC)**. Call a phone number and **Tomie speaks first** the instant the line connects — silky, vain, provocative, and faintly supernatural, with real-time interruption handling, keypad interaction, and a live "Obsession Index" HUD for demos.

[![License: MIT](https://img.shields.io/badge/License-MIT-c31432.svg)](./LICENSE)
![Node](https://img.shields.io/badge/Node-%3E%3D20-c31432)
![Twilio](https://img.shields.io/badge/Twilio-Conversation%20Relay-c31432)

---

## Highlights

- **She speaks first, natively** — uses Conversation Relay's `welcomeGreeting` TwiML attribute, played by Twilio immediately on connect *before* any LLM round-trip (~0 ms dead air, works even on slow networks). The greeting is pre-seeded into conversation memory so she remembers what she said.
- **Aristocratic menace, not a chatbot** — custom persona prompt tuned for phone TTS: 1–3 razor-short sentences, velvet-over-steel insults, possessive jealousy, supernatural hints. Lower-stability **ElevenLabs v4** voice with inline audio tags (`[chuckles]`, `[whispering]`, `[sighs]`).
- **True barge-in** — `interruptible="any"` plus server-side `AbortController` + epoch guards stop LLM streaming the instant a caller interrupts, and align chat history with what the caller *actually heard* (`utteranceUntilInterrupt`).
- **Zero-airtime hallucination hacks** — one-token lookahead streaming guarantees the final text token carries `last: true` without sending illegal empty tokens.
- **Obsession Index & Mood engine** — local, zero-latency state machine reacts to flattery, defiance, fear, and mention of other women; drives both the LLM's tone and a live gothic HUD (`public/index.html`, OBS-ready at 16:9).
- **Live keypad drama** — press `1` on the phone to test her patience; press `9` for an arrogant farewell followed by a clean `{"type":"end"}` + `<Hangup/>` teardown.
- **Offline mock mode + automated tests** — run the entire pipeline with `LLM_PROVIDER=mock` and zero API keys. `npm test` simulates a full PSTN session over WebSockets.
- **Outbound calls too** — `npm run make-call` makes Tomie *call you* (great for stage demos).

---

## Architecture

```text
 Phone call (PSTN)
      │
      ▼
 Twilio Number ──POST /twiml──► Express server
                                   │ returns TwiML:
                                   │ <Connect action=".../handoff">
                                   │   <ConversationRelay url="wss://.../ws"
                                   │     welcomeGreeting="[Tomie speaks first!]" .../>
                                   │ </Connect>
                                   │
 Twilio Conversation Relay ──WSS /ws──► TomieSession
   (Deepgram STT + ElevenLabs TTS)         │  • welcomeGreeting seeded into history
        ▲     │                           │  • interrupt -> AbortController + epoch guard
        │     └──── prompt (caller text) ──┤  • dtmf 9 -> farewell + {type:"end"}
        │                                  ▼
        └────── text tokens (last:true) ── OpenAI-compatible streaming LLM
                                                   │
 Local dashboard (/events WS) ◄────────────────────┘ mood / obsession / transcript events
      ▲
 OBS Browser Source → http://localhost:3000/
```

---

## Quick start

### 1. Prerequisites
- Node.js **20+**
- A **Twilio** account with a voice-capable phone number (a **paid/upgraded** number is strongly recommended for demos so Twilio's trial message doesn't play before Tomie)
- An **OpenAI-compatible API key** (or skip keys and use `LLM_PROVIDER=mock`)
- **ngrok** (or any public HTTPS tunnel / host such as Render, Railway, Fly.io)

### 2. Install & configure

```bash
git clone https://github.com/bc253181-coder/tomie-conversation-relay.git
cd tomie-conversation-relay
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`:

| Variable | Description |
|---|---|
| `PUBLIC_HOST` | Public tunnel domain **without** `https://`, e.g. `tomie-demo.ngrok.app` |
| `PORT` | Local port (default `3000`) |
| `LLM_PROVIDER` | `openai` (OpenAI-compatible) or `mock` (offline scripted lines, no key needed) |
| `OPENAI_API_KEY` | Your OpenAI / OpenRouter / compatible API key |
| `OPENAI_BASE_URL` | Optional custom endpoint (leave blank for OpenAI) |
| `OPENAI_MODEL` | Default `gpt-4o-mini` (fast, expressive, cheap) |
| `ELEVENLABS_VOICE` | Voice string, default `AZnzlk1XvdvUeBnXmlld-v4-0.35_0.8` (Domi, ElevenLabs v4) |
| `ENABLE_AUDIO_TAGS` | `true` for ElevenLabs v4 inline tags; set `false` if switching to Google/Polly TTS |
| `WELCOME_GREETING` | Exact first line spoken by Tomie upon answer |

### 3. Run locally + expose with ngrok

```bash
npm start
# in a second terminal:
ngrok http 3000
```

Copy your ngrok domain (e.g. `abc123.ngrok.app`) into `PUBLIC_HOST` in `.env` and restart `npm start`.

### 4. Point your Twilio number at the webhook

Twilio Console → **Phone Numbers → Manage → Active numbers** → select your number → **Voice Configuration**:

- **A call comes in** → `Webhook`
- URL: `https://<your-ngrok-domain>/twiml`
- Method: `HTTP POST` (GET also works)
- **Save configuration**

### 5. Call it — and open the live HUD

- Dial your Twilio number from any phone. **Tomie speaks first the moment it connects.**
- Open **`http://localhost:3000/`** in a browser (or add it as an **OBS Browser Source** at `1280×720`) to watch live subtitles, Obsession Index, and mood changes.
- On the phone keypad during the call: **`1`** = provoke her, **`9`** = she gives a farewell and ends the call.

---

## Optional: let Tomie call YOU (outbound demo)

In `.env` set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, and `CALL_TO_NUMBER` (E.164 format, e.g. `+6012XXXXXXX`), keep the server and ngrok running, then:

```bash
npm run make-call
```

> Trial accounts can only call **verified** numbers and play a trial prompt first. Upgrade the Twilio project for a clean, immersive demo.

---

## Voice tuning

- Default TTS: **ElevenLabs Domi** (`AZnzlk1XvdvUeBnXmlld`), model `v4`, stability `0.35`, similarity `0.8` — expressive, cool, dangerous.
- To change voices: pick any voice ID from Twilio's [Conversation Relay voice library](https://www.twilio.com/docs/voice/conversationrelay/voice-configuration) and set:
  `ELEVENLABS_VOICE=<VoiceID>-v4-0.35_0.8`
- Switching to **Google TTS** instead? Set `TTS_PROVIDER=Google`, `ELEVENLABS_VOICE=en-US-Journey-O`, and `ENABLE_AUDIO_TAGS=false` (the server automatically strips `[audio tags]` from streamed text so callers never hear the word "chuckles" read aloud).
- **Latency tip**: keep `max_tokens` small (default 140), use `gpt-4o-mini` / fast models, and keep `interruptSensitivity="medium"` if room noise causes false barge-ins.

---

## Safety & guardrails

The character is *theatrically* dangerous — supernatural menace and psychological arrogance, **never** real-world harm instructions. The system prompt enforces:
- No violence/self-harm/stalking/poisoning instructions or encouragement.
- If a caller expresses genuine intent to hurt themselves or others, Tomie immediately drops the cruelty, speaks warmly, and directs them to local emergency services / trusted people.
- Honest (but stylish) admission if sincerely asked whether she is an AI.

---

## Project layout

```text
src/
  config.js      env config loader
  persona.js     Tomie system prompt, mood/obsession state machine, audio-tag filter, mock lines
  llm.js         OpenAI-compatible streaming client + offline mock provider
  twiml.js       TwiML builders (<Connect action> + <ConversationRelay welcomeGreeting>)
  session.js     Per-call Conversation Relay WebSocket state machine
  server.js      Express + WebSocket server, /twiml, /handoff, /health, /events, static HUD
public/
  index.html     Live gothic HUD (subtitles, Obsession meter, mood badge, call timer) for OBS
scripts/
  make-call.mjs  Trigger an outbound phone call from Tomie
test/
  tomie.test.mjs Automated WebSocket end-to-end tests (node:test)
docs/
  DEMO_SCRIPT.md 3-minute demo video script (English narration & lines, shot-by-shot timing)
```

Run tests with zero credentials:

```bash
LLM_PROVIDER=mock npm test
```

---

### Optional GitHub Actions CI

GitHub blocks OAuth tokens without the `workflow` scope from pushing `.github/workflows/` directly. A ready-to-use workflow is included at `scripts/github-actions-ci.yml` — just copy it back into `.github/workflows/ci.yml` from a browser or a workflow-scoped token if you want CI enabled.

## License & character disclaimer

Source code is released under the **[MIT License](./LICENSE)**.

This is an **unofficial, non-commercial fan project**. "Tomie" is inspired by the manga character created by **Junji Ito (伊藤润二)**. All dialogue and prompts in this repository are original; no manga text is reproduced. This project is not affiliated with, endorsed by, or sponsored by Junji Ito, Twilio, OpenAI, or ElevenLabs. Twilio Conversation Relay usage is subject to Twilio's AI/ML terms.

---

## 中文快速上手（速查）

1. `npm install`，复制 `.env.example` 为 `.env`，填入 `OPENAI_API_KEY`（没 key 就先设 `LLM_PROVIDER=mock`）。
2. 运行 `npm start`，另开终端运行 `ngrok http 3000`，把 ngrok 域名（不带 https://）填进 `.env` 的 `PUBLIC_HOST` 并重启服务。
3. Twilio 控制台给号码配置来话 Webhook：`https://<ngrok域名>/twiml`（POST）。
4. 手机拨打 Twilio 号码：**一接通富江先开口**。同时浏览器打开 `http://localhost:3000/` 可看实时字幕、危险迷恋值（Obsession）和心情变化，可直接拖进 OBS 做演示画面。
5. 通话中按 `1` 挑衅她，按 `9` 让她撂下狠话主动挂断。三分钟演示视频的分镜与台词见 [`docs/DEMO_SCRIPT.md`](./docs/DEMO_SCRIPT.md)。
