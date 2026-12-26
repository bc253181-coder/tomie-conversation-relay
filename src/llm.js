import OpenAI from 'openai';
import {
  AudioTagFilter,
  mockReplyFor,
  moodInstruction,
  TOMIE_SYSTEM_PROMPT
} from './persona.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createLlmClient(config) {
  if (config.llmProvider === 'mock' || !config.openaiApiKey) {
    if (config.llmProvider !== 'mock') {
      console.warn('[LLM] OPENAI_API_KEY missing — falling back to scripted mock provider.');
    }
    return {
      provider: 'mock',
      async streamReply({ history, callerText, mood, obsession, signal, onToken }) {
        const raw = mockReplyFor(callerText || history.at(-1)?.content || '');
        const filter = new AudioTagFilter(config.enableAudioTags);
        const pieces = raw.match(/\S+\s*/g) || [];
        let full = '';
        for (const piece of pieces) {
          if (signal?.aborted) throw abortError();
          await sleep(25);
          const chunk = filter.push(piece);
          if (chunk) {
            full += chunk;
            onToken(chunk);
          }
        }
        return full.trim();
      }
    };
  }

  const client = new OpenAI({
    apiKey: config.openaiApiKey,
    baseURL: config.openaiBaseUrl
  });

  return {
    provider: 'openai',
    async streamReply({ history, mood, obsession, signal, onToken }) {
      const systemPrompt =
        TOMIE_SYSTEM_PROMPT +
        moodInstruction(mood, obsession) +
        (config.enableAudioTags ? '\nAudio tags ARE enabled for ElevenLabs v4.' : '\nAudio tags are DISABLED: never output square brackets.') +
        `\nSafety note: ${config.enableAudioTags ? '' : 'plain text only.'}`;

      const trimmed = history.slice(-18);
      const stream = await client.chat.completions.create(
        {
          model: config.openaiModel,
          temperature: 0.95,
          max_tokens: 140,
          stream: true,
          messages: [{ role: 'system', content: systemPrompt }, ...trimmed]
        },
        { signal }
      );

      const filter = new AudioTagFilter(config.enableAudioTags);
      let full = '';
      for await (const part of stream) {
        if (signal?.aborted) {
          stream.controller?.abort?.();
          throw abortError();
        }
        const delta = part.choices?.[0]?.delta?.content || '';
        const clean = filter.push(delta);
        if (clean) {
          full += clean;
          onToken(clean);
        }
      }
      return full.trim();
    }
  };
}

function abortError() {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}
