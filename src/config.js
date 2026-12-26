import 'dotenv/config';

function bool(val, fallback) {
  if (val === undefined || val === '') return fallback;
  return String(val).toLowerCase() === 'true';
}

export function loadConfig(overrides = {}) {
  const env = { ...process.env, ...overrides };
  const base = {
    port: Number(env.PORT || 3000),
    publicHost: (env.PUBLIC_HOST || '').replace(/^https?:\/\//, '').replace(/\/$/, ''),
    twilioAccountSid: env.TWILIO_ACCOUNT_SID || '',
    twilioAuthToken: env.TWILIO_AUTH_TOKEN || '',
    twilioPhoneNumber: env.TWILIO_PHONE_NUMBER || '',
    validateTwilioSignature: bool(env.VALIDATE_TWILIO_SIGNATURE, false),
    llmProvider: (env.LLM_PROVIDER || 'openai').toLowerCase(),
    openaiApiKey: env.OPENAI_API_KEY || '',
    openaiBaseUrl: env.OPENAI_BASE_URL || undefined,
    openaiModel: env.OPENAI_MODEL || 'gpt-4o-mini',
    ttsProvider: env.TTS_PROVIDER || 'ElevenLabs',
    voice: env.ELEVENLABS_VOICE || 'AZnzlk1XvdvUeBnXmlld-v4-0.35_0.8',
    language: env.LANGUAGE || 'en-US',
    transcriptionProvider: env.TRANSCRIPTION_PROVIDER || 'Deepgram',
    speechModel: env.SPEECH_MODEL || 'nova-3-general',
    enableAudioTags: bool(env.ENABLE_AUDIO_TAGS, true),
    welcomeGreeting:
      env.WELCOME_GREETING ||
      "[soft chuckle] Don't look so surprised. You called me... or maybe I let you think you did. Either way, you're mine for the next few minutes. Speak."
  };
  // Allow programmatic camelCase overrides (used by tests and embedding apps).
  const camelOverrides = Object.fromEntries(
    Object.entries(overrides).filter(([k]) => k !== k.toUpperCase())
  );
  return { ...base, ...camelOverrides };
}

export function resolvePublicHost(req, config) {
  if (config.publicHost) return config.publicHost;
  const forwarded = req.get('x-forwarded-host');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.get('host');
}
