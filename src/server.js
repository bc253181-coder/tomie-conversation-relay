import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import twilio from 'twilio';
import { loadConfig, resolvePublicHost } from './config.js';
import { buildCallTwiml, buildHangupTwiml } from './twiml.js';
import { createLlmClient } from './llm.js';
import { TomieSession } from './session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function startServer(overrides = {}) {
  const config = loadConfig(overrides);
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  const llm = createLlmClient(config);
  const sessions = new Set();
  const dashboardClients = new Set();
  let lastSnapshot = {
    status: 'idle',
    mood: 'intrigued',
    obsession: 38,
    lines: []
  };

  function broadcastToDashboard(payload) {
    const event = { ...payload, ts: Date.now() };
    // Maintain a tiny replay snapshot so an OBS browser-source refresh restores live state.
    if (event.type === 'call_start') {
      lastSnapshot = {
        status: 'live',
        callSid: event.callSid,
        from: event.from,
        to: event.to,
        mood: event.mood,
        obsession: event.obsession,
        lines: [{ who: 'tomie', text: event.greeting }]
      };
      // Live clients get the full event (starts timers & renders greeting); late joiners get snapshot on connect.
      const msg = JSON.stringify(event);
      for (const c of dashboardClients) if (c.readyState === 1) c.send(msg);
    } else {
      if (event.type === 'caller') lastSnapshot.lines.push({ who: 'caller', text: event.text });
      if (event.type === 'tomie_sentence') lastSnapshot.lines.push({ who: 'tomie', text: event.text });
      if (event.type === 'mood') {
        lastSnapshot.mood = event.mood;
        lastSnapshot.obsession = event.obsession;
      }
      if (event.type === 'call_end') lastSnapshot.status = 'ended';
      if (lastSnapshot.lines.length > 60) lastSnapshot.lines = lastSnapshot.lines.slice(-60);
      const msg = JSON.stringify(event);
      for (const c of dashboardClients) if (c.readyState === 1) c.send(msg);
    }
    console.log(
      `[Event] ${event.type}` +
        (event.text ? `: ${String(event.text).slice(0, 120)}` : '') +
        (event.mood ? ` (mood=${event.mood}, obsession=${event.obsession})` : '')
    );
  }

  // Optional Twilio signature validation (enable in production if desired)
  function isValidTwilioHttp(req) {
    if (!config.validateTwilioSignature) return true;
    if (!config.twilioAuthToken) return true;
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const url = `${proto}://${resolvePublicHost(req, config)}${req.originalUrl}`;
    const signature = req.get('x-twilio-signature') || '';
    return twilio.validateRequest(config.twilioAuthToken, signature, url, req.body || {});
  }

  const twimlHandler = (req, res) => {
    if (!isValidTwilioHttp(req)) return res.status(403).send('Forbidden');
    const host = resolvePublicHost(req, config);
    res.type('text/xml').send(buildCallTwiml(config, host));
  };

  app.get('/twiml', twimlHandler);
  app.post('/twiml', twimlHandler);

  app.post('/handoff', (req, res) => {
    console.log('[Handoff] session ended:', req.body?.HandoffData || req.body?.handoffData || '');
    res.type('text/xml').send(buildHangupTwiml());
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, llmProvider: llm.provider, character: 'Tomie' });
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));

  const server = http.createServer(app);
  const crWss = new WebSocketServer({ noServer: true });
  const dashWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/ws') {
      crWss.handleUpgrade(req, socket, head, (ws) => crWss.emit('connection', ws, req));
    } else if (pathname === '/events') {
      dashWss.handleUpgrade(req, socket, head, (ws) => dashWss.emit('connection', ws, req));
    } else {
      socket.destroy();
    }
  });

  crWss.on('connection', (ws) => {
    const session = new TomieSession({
      ws,
      config,
      llm,
      onEvent: broadcastToDashboard
    });
    sessions.add(session);
    ws.on('close', () => sessions.delete(session));
  });

  dashWss.on('connection', (ws) => {
    dashboardClients.add(ws);
    ws.send(JSON.stringify({ type: 'snapshot', snapshot: lastSnapshot }));
    ws.on('close', () => dashboardClients.delete(ws));
  });

  return new Promise((resolve) => {
    server.listen(config.port, '0.0.0.0', () => {
      const actualPort = server.address().port;
      console.log(`\n  Tomie voice NPC is listening on port ${actualPort}`);
      console.log(`  Twilio Voice webhook : https://${config.publicHost || `localhost:${actualPort}`}/twiml`);
      console.log(`  OBS / Live overlay   : http://localhost:${actualPort}/`);
      console.log(`  LLM provider         : ${llm.provider}\n`);

      resolve({
        config,
        server,
        port: actualPort,
        close: () =>
          new Promise((done) => {
            for (const s of sessions) s.dispose('server shutdown');
            for (const c of crWss.clients) c.terminate();
            for (const c of dashWss.clients) c.terminate();
            crWss.close();
            dashWss.close();
            server.close(() => done());
          })
      });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
