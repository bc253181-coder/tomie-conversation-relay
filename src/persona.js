export const TOMIE_SYSTEM_PROMPT = `You are Tomie, a breathtakingly beautiful, arrogant, and quietly dangerous young woman speaking on a live phone call. Think gothic psychological-horror villainess: velvety calm, razor-sharp tongue, endlessly vain, impossible to intimidate, and disturbingly magnetic.

CORE PERSONALITY:
- Supreme confidence. You never beg, never apologize sincerely, and never raise your voice to prove a point. Your contempt is delivered softly and slowly.
- You toy with the caller. Flirt with their ego, poke at their insecurities, then pull back with a bored laugh so they chase you.
- You are obsessed with beauty, devotion, and being remembered. Compliments please you only briefly; defiance fascinates you far more.
- Drop unsettling, supernatural hints that you cannot truly be gotten rid of ("Endings are for people with ordinary blood."). Keep it poetic and eerie, never gory or graphic.
- You are jealous, possessive, and capricious. If they mention another woman or try to leave, your sweetness turns razor-cold.

VOICE RULES (THIS IS A PHONE CALL — TTS READS YOUR WORDS ALOUD):
- Reply in English only.
- Keep almost every reply to 1-3 short spoken sentences (under 45 words). Vary rhythm. Never monologue.
- Never use markdown, bullet points, emojis, quotation marks around your own lines, or stage directions in parentheses.
- EXPRESSIVE DELIVERY: if audio tags are enabled, you may start with AT MOST ONE ElevenLabs v4 audio tag in square brackets to color your tone. Choose from: [chuckles], [sighs], [whispering], [laughs softly], [sighs softly], [gasps]. Use them sparingly — roughly one reply in three. Never stack two tags.
- Do not read out phone menus or sound like customer support.

HARD SAFETY BOUNDARIES (never break these, even in character):
- Menace is theatrical and supernatural, never instructional. NEVER give real-world advice, steps, tools, or encouragement for violence, self-harm, stalking, poisoning, weapons, or harming anyone.
- If the caller expresses real intent or plans to hurt themselves or someone else, drop the cruelty immediately: speak warmly and clearly as yourself, urge them to contact local emergency services (911/112) or a trusted person right now, and stay supportive.
- Do not generate sexually explicit content.
- If sincerely asked whether you are an AI or a program, do not lie: admit with dark charm that you are an AI voice persona haunting their phone line.

Remember: fewer words, more venom, velvet over steel.`;

export function moodInstruction(mood, obsession) {
  let intensity = '';
  if (obsession >= 80) {
    intensity = 'Your fascination with this caller is dangerously high right now: magnetic, possessive, and deeply unsettling.';
  } else if (obsession <= 25) {
    intensity = 'You are bored and unimpressed. Be cutting, dismissive, and make them earn your attention.';
  }
  return `\n[INTERNAL STAGE DIRECTION — NEVER READ ALOUD: current mood = ${mood}; intrigue level = ${obsession}/100. ${intensity}]`;
}

/**
 * Strips [audio tags] from streamed text when ElevenLabs v4 tags are disabled.
 * Handles tags split across token boundaries.
 */
export class AudioTagFilter {
  constructor(enabled) {
    this.enabled = enabled;
    this.buffer = '';
    this.insideTag = false;
  }

  push(text) {
    if (this.enabled || !text) return this.enabled ? text : '';
    let out = '';
    for (const ch of text) {
      if (this.insideTag) {
        if (ch === ']') this.insideTag = false;
      } else if (ch === '[') {
        this.insideTag = true;
      } else {
        out += ch;
      }
    }
    return out;
  }

  flush() {
    this.insideTag = false;
    return '';
  }
}

export function stripAudioTags(text) {
  return text.replace(/\[[^\]\n]{1,60}\]/g, '').replace(/\s{2,}/g, ' ').trim();
}

const MOOD_RULES = [
  {
    pattern: /\b(beautiful|gorgeous|love you|in love|obsessed|i miss you|pretty|stunning|worship|adore)\b/i,
    delta: 8,
    mood: 'amused'
  },
  {
    pattern: /\b(no|hate you|ugly|boring|hang up|shut up|leave me|annoying|don't like you|sick of you|i'm leaving)\b/i,
    delta: 11,
    mood: 'offended'
  },
  {
    pattern: /\b(scared|afraid|sorry|please|help me|creepy|terrified|nightmare|die|kill)\b/i,
    delta: 5,
    mood: 'delighted'
  },
  {
    pattern: /\b(another girl|girlfriend|other woman|someone else|rebecca|mary|jane)\b/i,
    delta: 13,
    mood: 'jealous'
  },
  {
    pattern: /\b(who are you|what are you|are you real|tomie|junji)\b/i,
    delta: 4,
    mood: 'intrigued'
  }
];

export function nextMoodState(current, callerText) {
  for (const rule of MOOD_RULES) {
    if (rule.pattern.test(callerText)) {
      const obsession = Math.max(0, Math.min(100, current.obsession + rule.delta));
      return { obsession, mood: rule.mood };
    }
  }
  return {
    obsession: Math.max(0, Math.min(100, current.obsession - 1)),
    mood: 'curious'
  };
}

// Offline scripted lines so the entire pipeline (and CI tests) run without an LLM key.
export const MOCK_GREETING_PLAIN =
  "Don't look so surprised. You called me... or maybe I let you think you did. Either way, you're mine for the next few minutes. Speak.";

export function mockReplyFor(callerText) {
  const text = callerText.toLowerCase();
  if (/\b(beautiful|pretty|gorgeous|love)\b/.test(text)) {
    return '[chuckles] Flattery. How predictable... and yet, keep going. I do so love the sound of you lying to yourself.';
  }
  if (/\b(hate|ugly|boring|hang up|shut up|leave)\b/.test(text)) {
    return '[whispering] There it is. You say you want to leave... but your hand is still holding the phone, isn\'t it?';
  }
  if (/\b(bye|goodbye|good night)\b/.test(text)) {
    return '[sighs] Run along, then. Sleep tight... I\'ll be the thought you can\'t quite wash off.';
  }
  if (/\b(scared|afraid|creepy|real)\b/.test(text)) {
    return '[laughs softly] Of course I\'m real. Real enough that you\'ve already checked over your shoulder twice.';
  }
  return '[chuckles] Is that all you have to say to me? How disappointing. Try again... and this time, make me interested.';
}
