import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startServer } from '../src/server.js';
import { AudioTagFilter, stripAudioTags } from '../src/persona.js';

function openClient(port, path = '/ws') {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    const inbox = [];
    const waiters = new Set();

    const runChecks = () => {
      for (const check of [...waiters]) {
        const done = check();
        if (done) waiters.delete(check);
      }
    };

    ws.on('message', (raw) => {
      inbox.push(JSON.parse(raw.toString()));
      runChecks();
    });
    ws.on('open', () => {
      resolve({
        ws,
        inbox,
        send: (obj) => ws.send(JSON.stringify(obj)),
        waitFor: (predicate, timeout = 4000) =>
          new Promise((res, rej) => {
            const entry = () => {
              const idx = inbox.findIndex(predicate);
              if (idx === -1) return false;
              clearTimeout(timer);
              res(inbox.splice(idx, 1)[0]);
              return true;
            };
            const timer = setTimeout(() => {
              waiters.delete(entry);
              rej(new Error('Timed out waiting for WS message. Got: ' + JSON.stringify(inbox)));
            }, timeout);
            if (entry()) return;
            waiters.add(entry);
          })
      });
    });
    ws.on('error', reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('AudioTagFilter strips cross-chunk tags when disabled and passes when enabled', () => {
  const off = new AudioTagFilter(false);
  assert.equal(off.push('[chuc'), '');
  assert.equal(off.push('kles] Hello '), ' Hello ');
  assert.equal(off.push('there'), 'there');
  assert.equal(stripAudioTags('[sighs] Fine.'), 'Fine.');

  const on = new AudioTagFilter(true);
  assert.equal(on.push('[chuckles] Hey'), '[chuckles] Hey');
});

test('TwiML webhook uses welcomeGreeting (Tomie speaks first) and places action on <Connect>', async (t) => {
  const srv = await startServer({ port: 0, publicHost: 'example.ngrok.app', llmProvider: 'mock' });
  t.after(() => srv.close());
  const res = await fetch(`http://127.0.0.1:${srv.port}/twiml`, { method: 'POST' });
  assert.equal(res.status, 200);
  const xml = await res.text();
  assert.match(xml, /<Connect action="https:\/\/example\.ngrok\.app\/handoff">/);
  assert.match(xml, /<ConversationRelay/);
  assert.match(xml, /welcomeGreeting="/);
  assert.match(xml, /url="wss:\/\/example\.ngrok\.app\/ws"/);
  assert.match(xml, /interruptible="any"/);
});

test('Full call simulation: setup -> prompt tokens end with last:true -> barge-in interrupt -> keypad 9 end + handoff hangup', async (t) => {
  const srv = await startServer({ port: 0, llmProvider: 'mock' });
  t.after(() => srv.close());

  const c = await openClient(srv.port);
  t.after(() => c.ws.close());
  c.send({ type: 'setup', callSid: 'CAtest123', from: '+15550000001', to: '+15550000002' });

  // Turn 1: caller flatters Tomie
  c.send({ type: 'prompt', voicePrompt: 'You are so beautiful, I cannot stop thinking about you.', last: true });
  const first = await c.waitFor((m) => m.type === 'text');
  assert.equal(first.type, 'text');
  assert.ok(first.token.length > 0);
  const lastTurn1 = await c.waitFor((m) => m.type === 'text' && m.last === true);
  assert.equal(lastTurn1.last, true);
  await sleep(50);

  // Turn 2: caller interrupts her — tokens must stop promptly and stream cancels cleanly
  c.send({ type: 'prompt', voicePrompt: 'Actually never mind, I am bored and want to hang up on you.', last: true });
  await sleep(60);
  c.send({ type: 'interrupt', utteranceUntilInterrupt: 'There it is. You say', durationUntilInterruptMs: 120 });
  await sleep(200);
  const countAfterInterrupt = c.inbox.length;

  // Turn 3: partial prompts (last:false) must NOT trigger an LLM reply
  c.send({ type: 'prompt', voicePrompt: 'um', last: false });
  await sleep(250);
  assert.equal(c.inbox.length, countAfterInterrupt, 'partial prompt last:false should be ignored');

  // Keypad 9: farewell + end message
  c.send({ type: 'dtmf', digit: '9' });
  await c.waitFor((m) => m.type === 'text' && m.last === true);
  const end = await c.waitFor((m) => m.type === 'end');
  assert.match(end.handoffData, /tomie-farewell/);

  // Handoff endpoint hangs up cleanly
  const hr = await fetch(`http://127.0.0.1:${srv.port}/handoff`, { method: 'POST' });
  assert.match(await hr.text(), /<Hangup\/>/);
});

test('Overlay dashboard receives live call events on /events', async (t) => {
  const srv = await startServer({ port: 0, llmProvider: 'mock' });
  t.after(() => srv.close());

  const dash = await openClient(srv.port, '/events');
  t.after(() => dash.ws.close());
  await dash.waitFor((m) => m.type === 'snapshot');

  const caller = await openClient(srv.port);
  t.after(() => caller.ws.close());
  caller.send({ type: 'setup', callSid: 'CAdash999', from: '+1555', to: '+1666' });
  await dash.waitFor((m) => m.type === 'call_start' && m.callSid === 'CAdash999');
  caller.send({ type: 'prompt', voicePrompt: 'You are gorgeous.', last: true });
  await dash.waitFor((m) => m.type === 'tomie_sentence');
});
