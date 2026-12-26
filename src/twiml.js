function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildCallTwiml(config, host, actionPath = '/handoff') {
  const proto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'ws' : 'wss';
  const wsUrl = `${proto}://${host}/ws`;
  const actionUrl = `${proto === 'wss' ? 'https' : 'http'}://${host}${actionPath}`;

  const attrs = [
    `url="${escapeXml(wsUrl)}"`,
    `welcomeGreeting="${escapeXml(config.welcomeGreeting)}"`,
    'welcomeGreetingInterruptible="any"',
    `language="${escapeXml(config.language)}"`,
    `ttsProvider="${escapeXml(config.ttsProvider)}"`,
    `voice="${escapeXml(config.voice)}"`,
    `transcriptionProvider="${escapeXml(config.transcriptionProvider)}"`,
    `speechModel="${escapeXml(config.speechModel)}"`,
    'interruptible="any"',
    'interruptSensitivity="medium"',
    'dtmfDetection="true"',
    'ignoreBackchannel="true"',
    'hints="Tomie, obsession, beauty, devotion, Junji Ito"'
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Connect action="${escapeXml(actionUrl)}">\n    <ConversationRelay\n      ${attrs.join('\n      ')}\n    />\n  </Connect>\n</Response>`;
}

export function buildHangupTwiml() {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Hangup/>\n</Response>`;
}
