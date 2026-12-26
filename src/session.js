import { stripAudioTags, nextMoodState } from './persona.js';

const FAREWELL_LINE =
  "You're hanging up on me? ...Fine. Keep my number. You'll call back. They always do.";

const SILENCE_LINES = [
  '[sighs] Hello? ...Don\'t tell me you\'ve already run out of things to say to me.',
  '[chuckles] That silence suits you. Nervous... and completely out of your depth.',
  'I can hear you breathing. It\'s the most honest thing you\'ve done all night.'
];

export class TomieSession {
  /**
   * @param {object} opts
   * @param {import('ws').WebSocket} opts.ws Conversation Relay socket
   * @param {object} opts.config
   * @param {object} opts.llm
   * @param {(event: object) => void} [opts.onEvent] dashboard event sink
   */
  constructor({ ws, config, llm, onEvent = () => {} }) {
    this.ws = ws;
    this.config = config;
    this.llm = llm;
    this.onEvent = onEvent;
    this.callSid = '';
    this.from = '';
    this.to = '';
    this.mood = 'intrigued';
    this.obsession = 38;
    this.history = [
      { role: 'assistant', content: stripAudioTags(config.welcomeGreeting) }
    ];
    this.epoch = 0;
    this.controller = null;
    this.closed = false;
    this.ending = false;
    this.silenceTimer = null;
    this.silenceIndex = 0;
    this.lastInterruptUtterance = '';
    this.activeAssistantMsg = null;

    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      this.handleMessage(msg).catch((err) => {
        console.error('[Session] message handler error:', err.message);
      });
    });

    ws.on('close', () => this.dispose('websocket closed'));
    ws.on('error', (err) => console.error('[Session] ws error:', err.message));
  }

  sendJson(payload) {
    if (this.closed || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  resetSilenceTimer() {
    clearTimeout(this.silenceTimer);
    if (this.closed || this.ending) return;
    this.silenceTimer = setTimeout(() => this.handleSilence(), 14000);
    this.silenceTimer.unref?.();
  }

  async handleMessage(msg) {
    if (this.closed) return;
    if (msg.type !== 'tokens-played') this.resetSilenceTimer();

    switch (msg.type) {
      case 'setup':
        this.callSid = msg.callSid || 'unknown';
        this.from = msg.from || '';
        this.to = msg.to || '';
        this.onEvent({
          type: 'call_start',
          callSid: this.callSid,
          from: this.from,
          to: this.to,
          greeting: this.history[0].content,
          mood: this.mood,
          obsession: this.obsession
        });
        break;

      case 'prompt': {
        const text = String(msg.voicePrompt || '').trim();
        if (!text) return;
        this.onEvent({ type: 'caller', text, last: Boolean(msg.last) });
        if (msg.last === false) return; // only answer finalized turns
        await this.startTurn(text);
        break;
      }

      case 'interrupt':
        this.handleInterrupt(msg);
        break;

      case 'dtmf':
        await this.handleDtmf(String(msg.digit || ''));
        break;

      case 'error':
        console.error('[ConversationRelay error]', msg);
        this.onEvent({ type: 'error', text: JSON.stringify(msg) });
        break;

      default:
        break;
    }
  }

  handleInterrupt(msg) {
    this.lastInterruptUtterance = String(msg.utteranceUntilInterrupt || '').trim();
    this.epoch += 1;

    if (this.controller) {
      // Still streaming tokens from LLM — abort the stream; turn finalizer records spoken text.
      this.controller.abort();
      this.controller = null;
    } else if (this.lastInterruptUtterance && this.activeAssistantMsg) {
      // LLM finished streaming, Twilio is still speaking: align history with what caller actually heard.
      this.activeAssistantMsg.content = this.lastInterruptUtterance;
    }

    this.onEvent({
      type: 'interrupted',
      text: this.lastInterruptUtterance
    });
  }

  async handleDtmf(digit) {
    this.onEvent({ type: 'dtmf', digit });
    if (digit === '9') {
      await this.sayFarewellAndEnd();
      return;
    }
    if (digit === '1') {
      await this.startTurn('(The caller pressed a key instead of answering you. They are testing your patience.)');
    }
  }

  async handleSilence() {
    if (this.closed || this.ending) return;
    const line = SILENCE_LINES[this.silenceIndex % SILENCE_LINES.length];
    this.silenceIndex += 1;
    const spoken = this.config.enableAudioTags ? line : stripAudioTags(line);
    const plain = stripAudioTags(line);
    this.history.push({ role: 'assistant', content: plain });
    this.activeAssistantMsg = this.history[this.history.length - 1];
    this.sendJson({ type: 'text', token: `${spoken} `, last: false, interruptible: true });
    this.sendJson({ type: 'text', token: '.', last: true, interruptible: true });
    this.onEvent({ type: 'tomie_sentence', text: plain, mood: this.mood, obsession: this.obsession });
  }

  async sayFarewellAndEnd() {
    if (this.ending) return;
    this.ending = true;
    clearTimeout(this.silenceTimer);
    this.epoch += 1;
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
    this.history.push({ role: 'assistant', content: FAREWELL_LINE });
    this.onEvent({
      type: 'tomie_sentence',
      text: FAREWELL_LINE,
      mood: 'dangerous',
      obsession: this.obsession
    });

    // Send farewell in two clean chunks; the final token carries last:true.
    this.sendJson({ type: 'text', token: "You're hanging up on me? ...Fine. Keep my number. ", last: false, interruptible: false });
    this.sendJson({ type: 'text', token: "You'll call back. They always do.", last: true, interruptible: false });
    this.sendJson({
      type: 'end',
      handoffData: JSON.stringify({ reasonCode: 'tomie-farewell', callSid: this.callSid })
    });
  }

  async startTurn(userText) {
    const myEpoch = ++this.epoch;
    if (this.controller) this.controller.abort();

    const updated = nextMoodState({ mood: this.mood, obsession: this.obsession }, userText);
    this.mood = updated.mood;
    this.obsession = updated.obsession;

    this.history.push({ role: 'user', content: userText });
    const assistantMsg = { role: 'assistant', content: '' };
    this.history.push(assistantMsg);
    this.activeAssistantMsg = assistantMsg;

    this.onEvent({ type: 'mood', mood: this.mood, obsession: this.obsession });

    const controller = new AbortController();
    this.controller = controller;

    // One-token lookahead: guarantees the final token of the turn carries last:true
    // without ever sending an empty or placeholder token.
    let pendingToken = null;
    const flushPending = (last) => {
      if (pendingToken === null) return false;
      const ok = this.sendJson({
        type: 'text',
        token: pendingToken,
        last,
        interruptible: true
      });
      pendingToken = null;
      return ok;
    };

    let completedNormally = false;
    try {
      const full = await this.llm.streamReply({
        history: this.history.slice(0, -1),
        callerText: userText,
        mood: this.mood,
        obsession: this.obsession,
        signal: controller.signal,
        onToken: (chunk) => {
          if (myEpoch !== this.epoch || this.closed) return;
          assistantMsg.content += chunk;
          flushPending(false);
          pendingToken = chunk;
        }
      });

      if (myEpoch === this.epoch && !this.closed) {
        if (!pendingToken) {
          pendingToken = full || 'Still there? Good.';
          assistantMsg.content = pendingToken;
        }
        flushPending(true);
        completedNormally = true;
        this.onEvent({
          type: 'tomie_sentence',
          text: stripAudioTags(assistantMsg.content),
          mood: this.mood,
          obsession: this.obsession
        });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('[LLM] error:', err.message);
        if (myEpoch === this.epoch && !this.closed) {
          const fallback = 'Did you just lose your nerve? ...Say that again.';
          assistantMsg.content = fallback;
          this.sendJson({ type: 'text', token: fallback, last: true, interruptible: true });
          completedNormally = true;
          this.onEvent({ type: 'tomie_sentence', text: fallback, mood: this.mood, obsession: this.obsession });
        }
      }
    } finally {
      if (this.controller === controller) this.controller = null;

      // Reconcile history with what the caller actually heard on the phone.
      if (this.lastInterruptUtterance && myEpoch === this.epoch + 1) {
        assistantMsg.content = this.lastInterruptUtterance;
      }
      if (!assistantMsg.content.trim()) {
        const idx = this.history.indexOf(assistantMsg);
        if (idx !== -1) this.history.splice(idx, 1);
        if (this.activeAssistantMsg === assistantMsg) this.activeAssistantMsg = null;
      }
      this.lastInterruptUtterance = '';

      if (!completedNormally && !this.closed) {
        this.onEvent({ type: 'turn_cancelled' });
      }
    }
  }

  dispose(reason = 'ended') {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.silenceTimer);
    this.epoch += 1;
    this.controller?.abort();
    this.onEvent({ type: 'call_end', callSid: this.callSid, reason });
  }
}
